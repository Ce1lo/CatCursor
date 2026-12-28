import AVFoundation
import Cocoa
import SwiftUI

final class SoundEngine {
  static let customDir: URL = {
    let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
    let dir = base.appendingPathComponent("PetCursor/Sounds", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }()

  private var players: [AVAudioPlayer] = []
  private var loopPlayer: AVAudioPlayer?
  private var loopKind: String?
  private var dataCache: [String: Data] = [:]

  private func resolveData(_ name: String) -> Data? {
    if let cached = dataCache[name] { return cached }
    let candidates: [URL?] = [
      Self.customDir.appendingPathComponent("\(name).wav"),
      Self.customDir.appendingPathComponent("\(name).mp3"),
      Bundle.main.url(forResource: name, withExtension: "mp3", subdirectory: "Sounds"),
      Bundle.main.url(forResource: name, withExtension: "wav", subdirectory: "Sounds"),
    ]
    for url in candidates {
      guard let url, FileManager.default.fileExists(atPath: url.path),
            let data = try? Data(contentsOf: url)
      else { continue }
      dataCache[name] = data
      return data
    }
    return nil
  }

  private func isDog(_ coat: String) -> Bool {
    coat == "dachshund" || coat == "golden" || coat == "dog" || coat == "pug"
  }

  private func isSmall(_ coat: String) -> Bool {
    coat == "hamster" || coat == "rabbit"
  }

  private func pitchRate(for coat: String) -> Float {
    let jitter = Float.random(in: 0.96...1.04)
    switch coat {
    case "dachshund": return 1.08 * jitter
    case "pug": return 1.04 * jitter
    case "golden": return 0.95 * jitter
    case "rabbit": return 0.94 * jitter
    default: return jitter
    }
  }

  private func pickName(event: String, coat: String) -> String? {
    switch event {
    case "voice":
      if coat == "dachshund" { return ["arf1", "arf2", "arf3", "bark1", "bark2"].randomElement() }
      if coat == "pug" { return ["boof1", "boof2", "ruff1", "ruff2", "ruff3"].randomElement() }
      if coat == "golden" { return ["bark1", "bark2", "bark3", "bark4"].randomElement() }
      if coat == "dog" { return ["wuf1", "wuf2", "wuf3", "bark1"].randomElement() }
      if coat == "hamster" { return ["squeak1", "squeak2", "squeak3", "squeak4"].randomElement() }
      if coat == "rabbit" { return ["peep1", "peep2", "thump1", "thump2"].randomElement() }
      return ["meow1", "meow2", "meow3", "meow4"].randomElement()
    case "softvoice":
      if isDog(coat) { return ["boof1", "boof2", "wuf1"].randomElement() }
      if isSmall(coat) { return ["peep1", "peep2", "nibble"].randomElement() }
      return ["mew1", "mew2"].randomElement()
    case "pat", "pats", "drop", "roll", "fall", "rub":
      return event
    default:
      return nil
    }
  }

  func play(event: String, coat: String, volume: Double) {
    let vol = Float(max(0.0, min(1.0, volume)))
    guard vol > 0.005 else { return }
    if event.hasPrefix("loop:") {
      let kind = String(event.dropFirst(5))
      if kind == "stop" { stopLoop() } else { startLoop(kind: kind, coat: coat, volume: Double(vol)) }
      return
    }
    guard let name = pickName(event: event, coat: coat),
          let data = resolveData(name),
          let p = try? AVAudioPlayer(data: data)
    else { return }
    p.volume = (event == "pat" || event == "pats" || event == "rub") ? vol * 0.65 : vol
    p.enableRate = true
    p.rate = (event == "voice" || event == "softvoice") ? pitchRate(for: coat) : Float.random(in: 0.97...1.03)
    p.prepareToPlay()
    p.play()
    players.removeAll { !$0.isPlaying }
    if players.count >= 8 { players.removeFirst() }
    players.append(p)
  }

  func startLoop(kind: String, coat: String, volume: Double) {
    let name: String
    if kind == "sleep" {
      name = isDog(coat) ? "dogsleep" : "sleep"
    } else {
      name = isDog(coat) ? "pant" : "purr"
    }
    if loopKind == "\(name)", let lp = loopPlayer {
      lp.volume = Float(max(0.0, min(1.0, volume))) * 0.45
      if !lp.isPlaying { lp.play() }
      return
    }
    stopLoop()
    guard let data = resolveData(name),
          let p = try? AVAudioPlayer(data: data)
    else { return }
    p.numberOfLoops = -1
    p.volume = Float(max(0.0, min(1.0, volume))) * 0.45
    p.prepareToPlay()
    p.play()
    loopPlayer = p
    loopKind = name
  }

  func updateVolume(_ volume: Double, enabled: Bool) {
    if !enabled { stopAll(); return }
    loopPlayer?.volume = Float(max(0.0, min(1.0, volume))) * 0.45
  }

  func stopLoop() {
    loopPlayer?.stop()
    loopPlayer = nil
    loopKind = nil
  }

  func stopAll() {
    stopLoop()
    players.forEach { $0.stop() }
    players.removeAll()
  }
}

// A background menu bar app otherwise gets success even while the arrow stays visible.
func enableBackgroundCursor() -> Bool {
  let handle = dlopen(nil, 0)
  guard let get = dlsym(handle, "CGSMainConnectionID"),
    let set = dlsym(handle, "CGSSetConnectionProperty")
  else { return false }
  let id = unsafeBitCast(get, to: (@convention(c) () -> Int32).self)()
  let property = unsafeBitCast(
    set, to: (@convention(c) (Int32, Int32, CFString, CFTypeRef) -> Int32).self)
  return property(id, id, "SetsCursorInBackground" as CFString, kCFBooleanTrue) == 0
}

struct AnimalOption: Identifiable {
  let id: String
  let title: String
  let icon: String
}

let allAnimals: [AnimalOption] = [
  .init(id: "dachshund", title: "Chó lạp xưởng", icon: "dog.fill"),
  .init(id: "golden", title: "Chó Golden", icon: "dog.fill"),
  .init(id: "dog", title: "Chó nâu", icon: "dog.fill"),
  .init(id: "pug", title: "Chó Pug", icon: "dog.fill"),
  .init(id: "black", title: "Mèo đen", icon: "cat.fill"),
  .init(id: "orange", title: "Mèo cam", icon: "cat.fill"),
  .init(id: "hamster", title: "Chuột Hamster", icon: "hare.fill"),
  .init(id: "rabbit", title: "Thỏ xám", icon: "hare.fill"),
]

let pointerStyles: [(key: String, title: String)] = [
  ("system", "Con trỏ gốc (tắt chấm đỏ)"),
  ("none", "Ẩn hết (chỉ thú cưng)"),
  ("minimal", "Chấm trắng tối giản"),
  ("paw", "Dấu chân nhỏ"),
  ("laser", "Chấm laser đỏ"),
]

let yarnColors: [(key: String, title: String)] = [
  ("gold", "Vàng"),
  ("red", "Đỏ"),
  ("blue", "Xanh dương"),
  ("pink", "Hồng"),
  ("purple", "Tím"),
]

let hatOptions: [(key: String, title: String)] = [
  ("none", "Không"),
  ("cap", "Mũ lưỡi trai"),
  ("bucket", "Mũ tai bèo"),
  ("beanie", "Mũ len"),
  ("santa", "Mũ Noel"),
  ("crown", "Vương miện"),
  ("wizard", "Mũ phù thủy"),
  ("beret", "Mũ nồi"),
  ("headphones", "Tai nghe"),
  ("halo", "Thiên thần"),
  ("sprout", "Mầm cây"),
]

let eyewearOptions: [(key: String, title: String)] = [
  ("none", "Không"),
  ("shades", "Kính râm"),
  ("round", "Kính tròn"),
  ("heart", "Kính tim"),
  ("blush", "Má hồng"),
]

let outfitPresets: [(key: String, title: String)] = [
  ("plain", "Trơn"),
  ("royal", "Hoàng gia"),
  ("cool", "Ngầu lòi"),
  ("bucket", "Đi chơi"),
  ("streamer", "Streamer"),
  ("santa", "Noel"),
  ("wizard", "Pháp sư"),
  ("angel", "Thiên thần"),
]

final class PetConfig: ObservableObject, Codable {
  @Published var coat: String = "dachshund"
  @Published var scale: Double = 0.85
  @Published var speed: Double = 1.0
  @Published var opacity: Double = 1.0
  @Published var lowPower: Bool = false
  @Published var smoothChase: Bool = true
  @Published var pointerStyle: String = "system"
  @Published var vfxClick: Bool = true
  @Published var vfxTrail: Bool = true
  @Published var vfxDust: Bool = true
  @Published var vfxMood: Bool = true
  @Published var vfxYarn: Bool = false
  @Published var yarnColor: String = "gold"
  @Published var sfxEnabled: Bool = true
  @Published var sfxVolume: Double = 0.45
  @Published var volumeReact: Bool = true
  @Published var customColor: Bool = false
  @Published var customFur: String = "#2D221E"
  @Published var customAccent: String = "#CB8742"
  @Published var customEye: String = "#EAB73C"
  @Published var customWord: String = ""
  // Outfit & proportions
  @Published var hat: String = "none"
  @Published var eyewear: String = "none"
  @Published var accessoryColor: String = "#E04F5F"
  @Published var chub: Double = 1.0
  @Published var headScale: Double = 1.0
  @Published var tailScale: Double = 1.0
  @Published var eyeScale: Double = 1.0
  @Published var outlineScale: Double = 1.0

  enum CodingKeys: String, CodingKey {
    case coat, scale, speed, opacity, lowPower, smoothChase, pointerStyle
    case vfxClick, vfxTrail, vfxDust, vfxMood, vfxYarn, yarnColor
    case sfxEnabled, sfxVolume, volumeReact
    case customColor, customFur, customAccent, customEye, customWord
    case hat, eyewear, accessoryColor
    case chub, headScale, tailScale, eyeScale, outlineScale
  }

  init() {}

  required init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    coat = try c.decodeIfPresent(String.self, forKey: .coat) ?? "dachshund"
    scale = try c.decodeIfPresent(Double.self, forKey: .scale) ?? 0.85
    speed = try c.decodeIfPresent(Double.self, forKey: .speed) ?? 1.0
    opacity = try c.decodeIfPresent(Double.self, forKey: .opacity) ?? 1.0
    lowPower = try c.decodeIfPresent(Bool.self, forKey: .lowPower) ?? false
    smoothChase = try c.decodeIfPresent(Bool.self, forKey: .smoothChase) ?? true
    pointerStyle = try c.decodeIfPresent(String.self, forKey: .pointerStyle) ?? "system"
    vfxClick = try c.decodeIfPresent(Bool.self, forKey: .vfxClick) ?? true
    vfxTrail = try c.decodeIfPresent(Bool.self, forKey: .vfxTrail) ?? true
    vfxDust = try c.decodeIfPresent(Bool.self, forKey: .vfxDust) ?? true
    vfxMood = try c.decodeIfPresent(Bool.self, forKey: .vfxMood) ?? true
    vfxYarn = try c.decodeIfPresent(Bool.self, forKey: .vfxYarn) ?? false
    yarnColor = try c.decodeIfPresent(String.self, forKey: .yarnColor) ?? "gold"
    sfxEnabled = try c.decodeIfPresent(Bool.self, forKey: .sfxEnabled) ?? true
    sfxVolume = try c.decodeIfPresent(Double.self, forKey: .sfxVolume) ?? 0.45
    volumeReact = try c.decodeIfPresent(Bool.self, forKey: .volumeReact) ?? true
    customColor = try c.decodeIfPresent(Bool.self, forKey: .customColor) ?? false
    customFur = try c.decodeIfPresent(String.self, forKey: .customFur) ?? "#2D221E"
    customAccent = try c.decodeIfPresent(String.self, forKey: .customAccent) ?? "#CB8742"
    customEye = try c.decodeIfPresent(String.self, forKey: .customEye) ?? "#EAB73C"
    customWord = try c.decodeIfPresent(String.self, forKey: .customWord) ?? ""
    hat = try c.decodeIfPresent(String.self, forKey: .hat) ?? "none"
    eyewear = try c.decodeIfPresent(String.self, forKey: .eyewear) ?? "none"
    accessoryColor = try c.decodeIfPresent(String.self, forKey: .accessoryColor) ?? "#E04F5F"
    chub = try c.decodeIfPresent(Double.self, forKey: .chub) ?? 1.0
    headScale = try c.decodeIfPresent(Double.self, forKey: .headScale) ?? 1.0
    tailScale = try c.decodeIfPresent(Double.self, forKey: .tailScale) ?? 1.0
    eyeScale = try c.decodeIfPresent(Double.self, forKey: .eyeScale) ?? 1.0
    outlineScale = try c.decodeIfPresent(Double.self, forKey: .outlineScale) ?? 1.0
  }

  func encode(to encoder: Encoder) throws {
    var c = encoder.container(keyedBy: CodingKeys.self)
    try c.encode(coat, forKey: .coat)
    try c.encode(scale, forKey: .scale)
    try c.encode(speed, forKey: .speed)
    try c.encode(opacity, forKey: .opacity)
    try c.encode(lowPower, forKey: .lowPower)
    try c.encode(smoothChase, forKey: .smoothChase)
    try c.encode(pointerStyle, forKey: .pointerStyle)
    try c.encode(vfxClick, forKey: .vfxClick)
    try c.encode(vfxTrail, forKey: .vfxTrail)
    try c.encode(vfxDust, forKey: .vfxDust)
    try c.encode(vfxMood, forKey: .vfxMood)
    try c.encode(vfxYarn, forKey: .vfxYarn)
    try c.encode(yarnColor, forKey: .yarnColor)
    try c.encode(sfxEnabled, forKey: .sfxEnabled)
    try c.encode(sfxVolume, forKey: .sfxVolume)
    try c.encode(volumeReact, forKey: .volumeReact)
    try c.encode(customColor, forKey: .customColor)
    try c.encode(customFur, forKey: .customFur)
    try c.encode(customAccent, forKey: .customAccent)
    try c.encode(customEye, forKey: .customEye)
    try c.encode(customWord, forKey: .customWord)
    try c.encode(hat, forKey: .hat)
    try c.encode(eyewear, forKey: .eyewear)
    try c.encode(accessoryColor, forKey: .accessoryColor)
    try c.encode(chub, forKey: .chub)
    try c.encode(headScale, forKey: .headScale)
    try c.encode(tailScale, forKey: .tailScale)
    try c.encode(eyeScale, forKey: .eyeScale)
    try c.encode(outlineScale, forKey: .outlineScale)
  }

  static func load() -> PetConfig {
    if let data = UserDefaults.standard.data(forKey: "petConfigV3"),
      let cfg = try? JSONDecoder().decode(PetConfig.self, from: data)
    {
      return cfg
    }
    return PetConfig()
  }

  func save() {
    if let data = try? JSONEncoder().encode(self) {
      UserDefaults.standard.set(data, forKey: "petConfigV3")
    }
  }

  func jsonString() -> String {
    guard let data = try? JSONEncoder().encode(self),
      let s = String(data: data, encoding: .utf8)
    else { return "{}" }
    return s
  }

  func applyPreset(_ preset: String) {
    switch preset {
    case "royal":
      hat = "crown"; eyewear = "none"; accessoryColor = "#FFD447"
    case "cool":
      hat = "cap"; eyewear = "shades"; accessoryColor = "#2E86DE"
    case "bucket":
      hat = "bucket"; eyewear = "blush"; accessoryColor = "#E8B968"
    case "streamer":
      hat = "headphones"; eyewear = "shades"; accessoryColor = "#8E44AD"
    case "santa":
      hat = "santa"; eyewear = "blush"; accessoryColor = "#D92B3A"
    case "wizard":
      hat = "wizard"; eyewear = "round"; accessoryColor = "#3E2F7E"
    case "angel":
      hat = "halo"; eyewear = "blush"; accessoryColor = "#F07BAE"
    default:
      hat = "none"; eyewear = "none"
    }
  }

  func randomizeOutfit() {
    let palette = ["#E04F5F", "#E9B53A", "#2E86DE", "#8E44AD", "#27AE60", "#F07BAE", "#FF7A1A"]
    hat = hatOptions.dropFirst().randomElement()?.key ?? "cap"
    eyewear = eyewearOptions.randomElement()?.key ?? "none"
    accessoryColor = palette.randomElement() ?? "#E04F5F"
  }

  func reset() {
    let fresh = PetConfig()
    coat = fresh.coat; scale = fresh.scale; speed = fresh.speed; opacity = fresh.opacity; lowPower = fresh.lowPower; smoothChase = fresh.smoothChase
    pointerStyle = fresh.pointerStyle
    vfxClick = fresh.vfxClick; vfxTrail = fresh.vfxTrail; vfxDust = fresh.vfxDust; vfxMood = fresh.vfxMood
    vfxYarn = fresh.vfxYarn; yarnColor = fresh.yarnColor
    sfxEnabled = fresh.sfxEnabled; sfxVolume = fresh.sfxVolume
    customColor = fresh.customColor; customFur = fresh.customFur; customAccent = fresh.customAccent
    customEye = fresh.customEye; customWord = fresh.customWord
    hat = fresh.hat; eyewear = fresh.eyewear
    accessoryColor = fresh.accessoryColor
    chub = fresh.chub; headScale = fresh.headScale; tailScale = fresh.tailScale
    eyeScale = fresh.eyeScale; outlineScale = fresh.outlineScale
  }
}

extension Color {
  init(hex: String) {
    let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var val: UInt64 = 0
    Scanner(string: clean).scanHexInt64(&val)
    self.init(
      red: Double((val >> 16) & 0xFF) / 255.0,
      green: Double((val >> 8) & 0xFF) / 255.0,
      blue: Double(val & 0xFF) / 255.0
    )
  }

  func toHex() -> String {
    let ns = NSColor(self).usingColorSpace(.sRGB) ?? NSColor.white
    let r = Int(round(max(0, min(1, ns.redComponent)) * 255))
    let g = Int(round(max(0, min(1, ns.greenComponent)) * 255))
    let b = Int(round(max(0, min(1, ns.blueComponent)) * 255))
    return String(format: "#%02X%02X%02X", r, g, b)
  }
}

struct OptionChipGrid: View {
  let options: [(key: String, title: String)]
  @Binding var selection: String
  var onChanged: () -> Void
  var columns: Int = 3

  var body: some View {
    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: columns), spacing: 6) {
      ForEach(options, id: \.key) { item in
        Button {
          selection = item.key
          onChanged()
        } label: {
          Text(item.title)
            .font(.system(size: 11.5, weight: selection == item.key ? .semibold : .regular))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 6)
            .padding(.horizontal, 6)
            .background(
              RoundedRectangle(cornerRadius: 7)
                .fill(selection == item.key ? Color.accentColor.opacity(0.22) : Color.secondary.opacity(0.09))
            )
            .overlay(
              RoundedRectangle(cornerRadius: 7)
                .stroke(selection == item.key ? Color.accentColor : Color.clear, lineWidth: 1.2)
            )
        }
        .buttonStyle(.plain)
      }
    }
  }
}

struct SettingsView: View {
  @ObservedObject var cfg: PetConfig
  var onChanged: () -> Void
  var onTestVoice: () -> Void = {}

  private func hexBinding(_ kp: ReferenceWritableKeyPath<PetConfig, String>) -> Binding<Color> {
    Binding(
      get: { Color(hex: cfg[keyPath: kp]) },
      set: { cfg[keyPath: kp] = $0.toHex(); onChanged() }
    )
  }

  private func sliderRow(_ title: String, _ valueText: String, _ value: Binding<Double>, range: ClosedRange<Double>, step: Double) -> some View {
    VStack(spacing: 2) {
      HStack {
        Text(title).font(.system(size: 12.5))
        Spacer()
        Text(valueText).font(.system(size: 12)).monospacedDigit().foregroundColor(.secondary)
      }
      Slider(value: value, in: range, step: step)
    }
  }

  var body: some View {
    TabView {
      // TAB 1: THÚ CƯNG
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          GroupBox("Thú cưng (8 loài)") {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
              ForEach(allAnimals) { animal in
                Button {
                  cfg.coat = animal.id
                  onChanged()
                } label: {
                  HStack(spacing: 6) {
                    Image(systemName: animal.icon)
                    Text(animal.title).font(.system(size: 12.5, weight: .medium))
                    Spacer()
                    if cfg.coat == animal.id {
                      Image(systemName: "checkmark.circle.fill").foregroundColor(.accentColor)
                    }
                  }
                  .padding(.horizontal, 10)
                  .padding(.vertical, 7)
                  .background(
                    RoundedRectangle(cornerRadius: 8)
                      .fill(cfg.coat == animal.id ? Color.accentColor.opacity(0.18) : Color.secondary.opacity(0.08))
                  )
                }
                .buttonStyle(.plain)
              }
            }
            .padding(6)
          }

          GroupBox("Kích cỡ & Dáng người") {
            VStack(spacing: 8) {
              sliderRow("Kích thước", "\(Int(round(cfg.scale * 100)))%", Binding(get: { cfg.scale }, set: { cfg.scale = $0; onChanged() }), range: 0.45...1.5, step: 0.01)
              sliderRow("Tốc độ di chuyển", String(format: "%.2fx", cfg.speed), Binding(get: { cfg.speed }, set: { cfg.speed = $0; onChanged() }), range: 0.5...2.0, step: 0.05)
              sliderRow("Độ mờ", "\(Int(round(cfg.opacity * 100)))%", Binding(get: { cfg.opacity }, set: { cfg.opacity = $0; onChanged() }), range: 0.4...1.0, step: 0.02)
              Toggle("Chạy mượt theo chuột (chống tốc biến)", isOn: Binding(get: { cfg.smoothChase }, set: { cfg.smoothChase = $0; onChanged() }))
              Divider()
              sliderRow("Độ mũm mĩm", String(format: "%.2fx", cfg.chub), Binding(get: { cfg.chub }, set: { cfg.chub = $0; onChanged() }), range: 0.75...1.45, step: 0.02)
              sliderRow("Cỡ đầu", String(format: "%.2fx", cfg.headScale), Binding(get: { cfg.headScale }, set: { cfg.headScale = $0; onChanged() }), range: 0.75...1.35, step: 0.02)
              sliderRow("Độ dài đuôi", String(format: "%.2fx", cfg.tailScale), Binding(get: { cfg.tailScale }, set: { cfg.tailScale = $0; onChanged() }), range: 0.5...1.6, step: 0.02)
              sliderRow("Cỡ mắt", String(format: "%.2fx", cfg.eyeScale), Binding(get: { cfg.eyeScale }, set: { cfg.eyeScale = $0; onChanged() }), range: 0.7...1.45, step: 0.02)
              sliderRow("Độ dày viền", String(format: "%.2fx", cfg.outlineScale), Binding(get: { cfg.outlineScale }, set: { cfg.outlineScale = $0; onChanged() }), range: 0.5...1.8, step: 0.05)
            }
            .padding(6)
          }

          GroupBox("Màu lông & Chữ kêu") {
            VStack(alignment: .leading, spacing: 8) {
              Toggle("Tự chỉnh màu lông & chữ kêu", isOn: Binding(get: { cfg.customColor }, set: { cfg.customColor = $0; onChanged() }))
              if cfg.customColor {
                HStack(spacing: 14) {
                  ColorPicker("Lông chính", selection: hexBinding(\.customFur), supportsOpacity: false)
                  ColorPicker("Mảng/Tai", selection: hexBinding(\.customAccent), supportsOpacity: false)
                  ColorPicker("Mắt", selection: hexBinding(\.customEye), supportsOpacity: false)
                }
                .font(.caption)
                HStack {
                  Text("Chữ kêu:")
                  TextField("VD: GÂU!, MEOW!", text: Binding(get: { cfg.customWord }, set: { cfg.customWord = $0; onChanged() }))
                    .textFieldStyle(.roundedBorder)
                }
              }
            }
            .padding(6)
          }
        }
        .padding(14)
      }
      .tabItem { Label("Thú cưng", systemImage: "dog.fill") }

      // TAB 2: NGOẠI TRANG
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          GroupBox("Bộ phối sẵn & Ngẫu nhiên") {
            VStack(spacing: 8) {
              LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                ForEach(outfitPresets, id: \.key) { preset in
                  Button(preset.title) {
                    cfg.applyPreset(preset.key)
                    onChanged()
                  }
                  .buttonStyle(.bordered)
                }
              }
              HStack {
                ColorPicker("Màu phụ kiện", selection: hexBinding(\.accessoryColor), supportsOpacity: false)
                Spacer()
                Button("Ngẫu nhiên 🎲") {
                  cfg.randomizeOutfit()
                  onChanged()
                }
                .buttonStyle(.borderedProminent)
              }
            }
            .padding(6)
          }

          GroupBox("Mũ 3D (tai tự ép gọn khi đội)") {
            OptionChipGrid(options: hatOptions, selection: Binding(get: { cfg.hat }, set: { cfg.hat = $0 }), onChanged: onChanged, columns: 3)
              .padding(6)
          }

          GroupBox("Kính & Mặt") {
            OptionChipGrid(options: eyewearOptions, selection: Binding(get: { cfg.eyewear }, set: { cfg.eyewear = $0 }), onChanged: onChanged, columns: 3)
              .padding(6)
          }
        }
        .padding(14)
      }
      .tabItem { Label("Ngoại trang", systemImage: "sparkles") }

      // TAB 3: HIỆU ỨNG
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          GroupBox("Hiệu ứng tương tác VFX") {
            VStack(alignment: .leading, spacing: 9) {
              Toggle("Sóng & tia sáng khi click", isOn: Binding(get: { cfg.vfxClick }, set: { cfg.vfxClick = $0; onChanged() }))
              Toggle("Dấu chân khi chạy", isOn: Binding(get: { cfg.vfxTrail }, set: { cfg.vfxTrail = $0; onChanged() }))
              Toggle("Bụi chạy nhanh / cuộn trang", isOn: Binding(get: { cfg.vfxDust }, set: { cfg.vfxDust = $0; onChanged() }))
              Toggle("Cảm xúc (Tim / Sao / Zzz / Chữ)", isOn: Binding(get: { cfg.vfxMood }, set: { cfg.vfxMood = $0; onChanged() }))
              Divider()
              Toggle("Thả cuộn len lên màn hình (Đồ chơi)", isOn: Binding(get: { cfg.vfxYarn }, set: { cfg.vfxYarn = $0; onChanged() }))
              Text("Bật sẽ thả sẵn cuộn len trên màn hình để thú cưng húc & kéo chơi; tắt sẽ cất đi.")
                .font(.caption)
                .foregroundColor(.secondary)
              if cfg.vfxYarn {
                Picker("Màu cuộn len", selection: Binding(get: { cfg.yarnColor }, set: { cfg.yarnColor = $0; onChanged() })) {
                  ForEach(yarnColors, id: \.key) { item in
                    Text(item.title).tag(item.key)
                  }
                }
                .pickerStyle(.segmented)
              }
            }
            .padding(6)
          }

          GroupBox("Âm thanh (Native WAV + Thư mục riêng)") {
            VStack(alignment: .leading, spacing: 8) {
              Toggle("Bật âm thanh thú cưng & tương tác", isOn: Binding(get: { cfg.sfxEnabled }, set: { cfg.sfxEnabled = $0; onChanged() }))
              Toggle("Phản ứng khi chỉnh âm lượng hệ thống", isOn: Binding(get: { cfg.volumeReact }, set: { cfg.volumeReact = $0; onChanged() }))
              if cfg.sfxEnabled {
                sliderRow("Âm lượng", "\(Int(round(cfg.sfxVolume * 100)))%", Binding(get: { cfg.sfxVolume }, set: { cfg.sfxVolume = $0; onChanged() }), range: 0.05...1.0, step: 0.02)
              }
              HStack {
                Button("Nghe thử tiếng kêu 🔊") {
                  onTestVoice()
                }
                .buttonStyle(.borderedProminent)
                Spacer()
                Button("Mở thư mục âm thanh riêng…") {
                  NSWorkspace.shared.open(SoundEngine.customDir)
                }
                .buttonStyle(.bordered)
              }
              Text("Bỏ file .wav cùng tên (bark1..3, boof1..2, pant, dogsleep, meow1..4, mew1..2, purr, sleep, squeak1..2, pat, pats, drop, roll, fall, rub) vào thư mục riêng để ghi đè âm thanh mặc định.")
                .font(.caption)
                .foregroundColor(.secondary)
            }
            .padding(6)
          }
        }
        .padding(14)
      }
      .tabItem { Label("Hiệu ứng", systemImage: "wand.and.stars") }

      // TAB 4: CON TRỎ
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          GroupBox("Kiểu con trỏ chuột") {
            VStack(alignment: .leading, spacing: 8) {
              ForEach(pointerStyles, id: \.key) { item in
                Button {
                  cfg.pointerStyle = item.key
                  onChanged()
                } label: {
                  HStack {
                    Image(systemName: cfg.pointerStyle == item.key ? "largecircle.fill.circle" : "circle")
                      .foregroundColor(cfg.pointerStyle == item.key ? .accentColor : .secondary)
                    Text(item.title)
                    Spacer()
                  }
                  .padding(.vertical, 5)
                }
                .buttonStyle(.plain)
              }
              Text("Mặc định giữ con trỏ gốc của macOS và tắt chấm đỏ.")
                .font(.caption)
                .foregroundColor(.secondary)
            }
            .padding(6)
          }

          GroupBox("Hiệu năng & Khôi phục") {
            VStack(alignment: .leading, spacing: 10) {
              Toggle("Giới hạn 60 FPS (tiết kiệm CPU)", isOn: Binding(get: { cfg.lowPower }, set: { cfg.lowPower = $0; onChanged() }))
              HStack {
                Spacer()
                Button("Đặt lại mặc định") {
                  cfg.reset()
                  onChanged()
                }
              }
            }
            .padding(6)
          }
        }
        .padding(14)
      }
      .tabItem { Label("Con trỏ", systemImage: "cursorarrow") }
    }
    .frame(minWidth: 460, minHeight: 580)
  }
}

struct RemoteInput {
  private var lastPID: pid_t = -1
  private var lastName = ""
  private var remoteSender = false
  private(set) var awaitingInput = true
  private var lastRemote = -Double.infinity
  private var uuOverlay = false
  private(set) var active = false

  static func isRemote(_ name: String) -> Bool {
    let source = name.lowercased()
    let names = [
      "uuremoteserver", "uuremoteservice", "uuremote", "sunlogin", "rustdesk",
      "todesk", "teamviewer", "anydesk", "screensharingd", "screensharingagent",
      "ardagent", "remoting_host", "parsecd", "splashtop", "srserver", "jumpdesktopconnect",
    ]
    return names.contains { source.hasPrefix($0) }
  }

  mutating func inspect(_ event: NSEvent) {
    guard let cg = event.cgEvent else { return }
    let pid = pid_t(truncatingIfNeeded: cg.getIntegerValueField(.eventSourceUnixProcessID))
    if lastPID != pid {
      lastPID = pid
      lastName = ""
      if pid > 0 {
        var buffer = [CChar](repeating: 0, count: 1024)
        let count = proc_name(pid, &buffer, UInt32(buffer.count))
        if count > 0 {
          lastName = String(cString: buffer)
        } else {
          lastName =
            NSRunningApplication(processIdentifier: pid)?.executableURL?.lastPathComponent ?? ""
        }
      }
      remoteSender = pid > 0 && Self.isRemote(lastName)
    }
    let hardware =
      !remoteSender && (active || awaitingInput)
      && (pid == 0 || lastName == "WindowServer"
        || CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: .mouseMoved) < 0.1)
      && (event.type == .mouseMoved || event.type == .leftMouseDragged)
      && (event.deltaX != 0 || event.deltaY != 0)
    input(remote: remoteSender, local: hardware, now: event.timestamp)
  }

  mutating func input(remote: Bool, local: Bool, now: TimeInterval) {
    if remote || local { awaitingInput = false }
    if remote {
      active = true
      lastRemote = now
    } else if local && now - lastRemote > 0.5 {
      active = false
    }
  }

  mutating func checkUU() {
    guard
      let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], 0)
        as? [[String: Any]]
    else { return }
    let present = windows.contains { w in
      guard w[kCGWindowOwnerName as String] as? String == "UURemoteServer",
        let level = w[kCGWindowLayer as String] as? Int,
        level >= Int(CGWindowLevelForKey(.cursorWindow)),
        let bounds = w[kCGWindowBounds as String] as? [String: CGFloat],
        let width = bounds["Width"], let height = bounds["Height"]
      else { return false }
      return NSScreen.screens.contains {
        width >= $0.frame.width - 1 && height >= $0.frame.height - 1
      }
    }
    if present && !uuOverlay { active = true }
    uuOverlay = present
  }
}

func overlay(_ rect: NSRect, level: Int) -> NSPanel {
  let panel = NSPanel(
    contentRect: rect, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
    defer: false)
  panel.backgroundColor = .clear
  panel.isOpaque = false
  panel.hasShadow = false
  panel.hidesOnDeactivate = false
  panel.ignoresMouseEvents = true
  panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
  panel.level = .init(rawValue: Int(CGWindowLevelForKey(.cursorWindow)) + level)
  panel.animationBehavior = .none
  return panel
}

final class PointerView: NSView {
  var style: String = "system" { didSet { needsDisplay = true } }

  override func draw(_ dirtyRect: NSRect) {
    let cx = bounds.midX, cy = bounds.midY
    switch style {
    case "minimal":
      let r: CGFloat = 5
      let path = NSBezierPath(ovalIn: NSRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2))
      NSColor.white.withAlphaComponent(0.95).setFill()
      path.fill()
      NSColor.black.withAlphaComponent(0.7).setStroke()
      path.lineWidth = 1.5
      path.stroke()
    case "paw":
      let accent = NSColor(srgbRed: 0.92, green: 0.71, blue: 0.23, alpha: 0.95)
      NSColor.white.setFill()
      NSBezierPath(ovalIn: NSRect(x: cx - 5.5, y: cy - 6.5, width: 11, height: 8.5)).fill()
      accent.setFill()
      NSBezierPath(ovalIn: NSRect(x: cx - 4.2, y: cy - 5.2, width: 8.4, height: 6.2)).fill()
      let toes: [(CGFloat, CGFloat)] = [(-5.0, 2.2), (-2.0, 4.8), (2.0, 4.8), (5.0, 2.2)]
      for (dx, dy) in toes {
        NSColor.white.setFill()
        NSBezierPath(ovalIn: NSRect(x: cx + dx - 2.6, y: cy + dy - 2.6, width: 5.2, height: 5.2)).fill()
        accent.setFill()
        NSBezierPath(ovalIn: NSRect(x: cx + dx - 1.7, y: cy + dy - 1.7, width: 3.4, height: 3.4)).fill()
      }
    case "laser":
      let red = NSColor(srgbRed: 1, green: 0.045, blue: 0.08, alpha: 1)
      NSGradient(starting: red.withAlphaComponent(0.8), ending: red.withAlphaComponent(0))!
        .draw(in: NSBezierPath(ovalIn: bounds), relativeCenterPosition: .zero)
      NSColor.white.setFill()
      NSBezierPath(ovalIn: bounds.insetBy(dx: 7, dy: 7)).fill()
      red.setFill()
      NSBezierPath(ovalIn: bounds.insetBy(dx: 8.5, dy: 8.5)).fill()
      NSColor.white.withAlphaComponent(0.85).setFill()
      NSBezierPath(ovalIn: bounds.insetBy(dx: 11, dy: 11)).fill()
    default:
      break
    }
  }
}

final class App: NSObject, NSApplicationDelegate {
  let cfg = PetConfig.load()
  let sound = SoundEngine()
  let engine = MotionEngine()
  let vfx = VFXOverlayController()
  let volumeObserver = OutputVolumeObserver()
  let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
  let dot = overlay(NSRect(x: 0, y: 0, width: 24, height: 24), level: 0)
  let dotView = PointerView(frame: NSRect(x: 0, y: 0, width: 24, height: 24))
  let petPanel = overlay(NSRect(x: 0, y: 0, width: 300, height: 300), level: -1)
  let petView = VectorCanvasView(frame: NSRect(x: 0, y: 0, width: 300, height: 300))
  let yarnPanel = overlay(NSRect(x: 0, y: 0, width: 300, height: 300), level: -1)
  let yarnView = VectorCanvasView(frame: NSRect(x: 0, y: 0, width: 300, height: 300))
  var settingsWindow: NSWindow?

  lazy var supported = enableBackgroundCursor()
  var remote = RemoteInput()
  var sessionTimer: Timer?
  var keepPointer: Bool { cfg.pointerStyle == "system" || remote.active || remote.awaitingInput }
  var usesCustomDot: Bool { cfg.pointerStyle == "minimal" || cfg.pointerStyle == "paw" || cfg.pointerStyle == "laser" }
  var lastRefresh = -Double.infinity
  var lastStepTime: TimeInterval = 0
  var lastMode = false
  var isSleeping = false
  var lastYarnBehind: Bool?

  let visible = dlsym(dlopen(nil, 0), "CGCursorIsVisible").map {
    unsafeBitCast($0, to: (@convention(c) () -> Bool).self)
  }
  var nextCheck: TimeInterval = 0
  var hidden = false, paused = false, ready = false, drawn = false
  var screen: NSRect?
  var previous: NSPoint?
  var pressOrigin: NSPoint?
  var dragging = false
  var pendingAction = ""
  var pendingDx: CGFloat = 0
  var pendingDy: CGFloat = 0
  var timer: CADisplayLink?
  var monitors = [Any]()
  var fpsCount = 0
  var fpsStart: TimeInterval = 0

  func updatePointerMode() {
    let kp = keepPointer
    if kp != lastMode {
      lastMode = kp
      if kp { releaseCursor() }
    }
    dotView.style = cfg.pointerStyle
    if !usesCustomDot || dragging || paused {
      dot.orderOut(nil)
    }
    previous = nil
    menu()
  }

  func releaseCursor() {
    if hidden {
      CGDisplayShowCursor(0)
      hidden = false
    }
  }

  func configureRate() {
    if isSleeping && !vfx.isActive {
      timer?.preferredFrameRateRange = CAFrameRateRange(minimum: 10, maximum: 15, preferred: 10)
    } else if cfg.lowPower {
      timer?.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
    } else {
      timer?.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 165, preferred: 120)
    }
  }

  func pushConfig() {
    cfg.save()
    sound.updateVolume(cfg.sfxVolume, enabled: cfg.sfxEnabled)
    engine.setConfig(cfg.jsonString())
    if !cfg.vfxYarn {
      yarnPanel.orderOut(nil)
    }
    configureRate()
    updatePointerMode()
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    if CommandLine.arguments.contains("--low-power") { cfg.lowPower = true }
    if let err = engine.lastError {
      fail(err)
      return
    }
    status.button?.image =
      NSImage(systemSymbolName: "dog.fill", accessibilityDescription: "PetCursor")
      ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "PetCursor")
    remote.checkUU()
    lastMode = keepPointer
    dotView.style = cfg.pointerStyle
    dot.contentView = dotView
    petPanel.contentView = petView
    yarnPanel.contentView = yarnView
    engine.setConfig(cfg.jsonString())
    ready = true
    menu()

    volumeObserver.onChanged = { [weak self] up in
      guard let self, !self.paused, self.cfg.volumeReact else { return }
      self.pendingAction = up ? "up" : "down"
      self.wakeFromSleep()
    }
    volumeObserver.start()

    sessionTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
      guard let self, !self.paused else { return }
      // Control Center cursor visibility guard
      if self.hidden && !self.petPanel.occlusionState.contains(.visible) {
        self.releaseCursor()
      }
      if self.cfg.pointerStyle != "system",
         !NSRunningApplication.runningApplications(withBundleIdentifier: "com.netease.uuremote").isEmpty {
        self.remote.checkUU()
        self.updatePointerMode()
      }
    }

    let mask: NSEvent.EventTypeMask = [
      .mouseMoved, .leftMouseDown, .leftMouseDragged, .leftMouseUp, .rightMouseDown,
      .otherMouseDown, .scrollWheel,
    ]
    if let global = NSEvent.addGlobalMonitorForEvents(
      matching: mask, handler: { [weak self] e in self?.event(e) })
    {
      monitors.append(global)
    }
    if let local = NSEvent.addLocalMonitorForEvents(
      matching: mask,
      handler: { [weak self] e in
        self?.event(e)
        return e
      })
    {
      monitors.append(local)
    }

    let clock = petPanel.displayLink(target: self, selector: #selector(refresh(_:)))
    timer = clock
    lastStepTime = ProcessInfo.processInfo.systemUptime
    configureRate()
    clock.add(to: .main, forMode: .common)
    stepFrame(now: lastStepTime)
  }

  func wakeFromSleep() {
    if isSleeping {
      isSleeping = false
      configureRate()
    }
  }

  @objc func openSettings() {
    if settingsWindow == nil {
      let hosting = NSHostingController(rootView: SettingsView(cfg: cfg, onChanged: { [weak self] in
        self?.pushConfig()
      }, onTestVoice: { [weak self] in
        guard let self else { return }
        self.sound.play(event: "voice", coat: self.cfg.coat, volume: max(0.25, self.cfg.sfxVolume))
      }))
      let win = NSWindow(contentViewController: hosting)
      win.title = "Cài đặt PetCursor"
      win.setContentSize(NSSize(width: 470, height: 610))
      win.styleMask = [.titled, .closable, .miniaturizable, .resizable]
      win.isReleasedWhenClosed = false
      win.center()
      settingsWindow = win
    }
    NSApp.activate(ignoringOtherApps: true)
    settingsWindow?.makeKeyAndOrderFront(nil)
  }

  @objc func refresh(_ clock: CADisplayLink) {
    let now = clock.timestamp
    let minInterval: TimeInterval = (isSleeping && !vfx.isActive) ? (1.0 / 10.0 - 0.004) : (cfg.lowPower ? (1.0 / 60.0 - 0.002) : 0)
    if minInterval > 0 && now - lastRefresh < minInterval { return }
    lastRefresh = now
    stepFrame(now: now)
  }

  func menu() {
    let m = NSMenu()
    func addItem(_ menu: NSMenu, _ title: String, _ action: Selector?, _ tag: Int = 0, _ checked: Bool = false, key: String = "") {
      let i = menu.addItem(withTitle: title, action: action, keyEquivalent: key)
      i.target = action == nil ? nil : self
      i.tag = tag
      i.state = checked ? .on : .off
    }
    addItem(m, paused ? "Tiếp tục PetCursor" : "Tạm dừng", #selector(toggle))
    addItem(m, "Cài đặt & Ngoại trang…", #selector(openSettings), key: ",")
    addItem(m, "Thả cuộn len (Đồ chơi)", #selector(toggleYarn), 0, cfg.vfxYarn)
    addItem(m, "Chạy mượt (chống tốc biến)", #selector(toggleSmoothChase), 0, cfg.smoothChase)
    addItem(m, "Ngẫu nhiên ngoại trang 🎲", #selector(randomOutfit))
    m.addItem(.separator())

    let petMenu = NSMenu()
    for (idx, a) in allAnimals.enumerated() {
      addItem(petMenu, a.title, #selector(pickAnimal(_:)), idx, cfg.coat == a.id)
    }
    let petItem = m.addItem(withTitle: "Chọn thú cưng", action: nil, keyEquivalent: "")
    petItem.submenu = petMenu

    let ptrMenu = NSMenu()
    for (idx, p) in pointerStyles.enumerated() {
      addItem(ptrMenu, p.title, #selector(pickPointer(_:)), idx, cfg.pointerStyle == p.key)
    }
    let ptrItem = m.addItem(withTitle: "Kiểu con trỏ", action: nil, keyEquivalent: "")
    ptrItem.submenu = ptrMenu

    m.addItem(.separator())
    addItem(m, "Thoát PetCursor", #selector(quit), key: "q")
    status.menu = m
  }

  @objc func toggleYarn() {
    cfg.vfxYarn.toggle()
    wakeFromSleep()
    pushConfig()
  }

  @objc func toggleSmoothChase() {
    cfg.smoothChase.toggle()
    pushConfig()
  }

  @objc func randomOutfit() {
    cfg.randomizeOutfit()
    pushConfig()
  }

  @objc func pickAnimal(_ item: NSMenuItem) {
    guard allAnimals.indices.contains(item.tag) else { return }
    cfg.coat = allAnimals[item.tag].id
    wakeFromSleep()
    pushConfig()
  }

  @objc func pickPointer(_ item: NSMenuItem) {
    guard pointerStyles.indices.contains(item.tag) else { return }
    cfg.pointerStyle = pointerStyles[item.tag].key
    pushConfig()
  }

  @objc func quit() { NSApp.terminate(nil) }

  @objc func toggle() {
    paused.toggle()
    timer?.isPaused = paused
    if paused {
      restore()
    } else {
      remote.checkUU()
      updatePointerMode()
      lastStepTime = ProcessInfo.processInfo.systemUptime
      wakeFromSleep()
      stepFrame(now: lastStepTime)
    }
    menu()
  }

  func restore() {
    sound.stopAll()
    releaseCursor()
    dot.orderOut(nil)
    petPanel.orderOut(nil)
    yarnPanel.orderOut(nil)
    vfx.clear()
    previous = nil
    pressOrigin = nil
    dragging = false
    pendingAction = ""
    screen = nil
    lastYarnBehind = nil
    isSleeping = false
    engine.reset()
  }

  func applicationWillTerminate(_ notification: Notification) {
    volumeObserver.stop()
    sessionTimer?.invalidate()
    timer?.invalidate()
    monitors.forEach(NSEvent.removeMonitor)
    restore()
  }

  func applicationDidChangeScreenParameters(_ notification: Notification) {
    screen = nil
    previous = nil
  }

  func event(_ e: NSEvent) {
    let before = remote.active
    remote.inspect(e)
    if keepPointer != lastMode { updatePointerMode() } else if before != remote.active { menu() }
    guard !paused else { return }
    if e.type == .mouseMoved || e.type == .leftMouseDragged {
      wakeFromSleep()
      return
    }
    wakeFromSleep()
    switch e.type {
    case .scrollWheel:
      pendingAction = "scroll"
      pendingDx = e.scrollingDeltaX
      pendingDy = -e.scrollingDeltaY
    case .leftMouseUp:
      break
    case .leftMouseDown:
      pendingAction = e.modifierFlags.contains(.control) ? "right" : "left"
    case .rightMouseDown:
      pendingAction = "right"
    default:
      pendingAction = "both"
    }
  }

  func stepFrame(now: TimeInterval) {
    guard ready, !paused else { return }
    let dt = max(0.001, min(0.05, now - lastStepTime))
    lastStepTime = now

    if !keepPointer && hidden && now >= nextCheck {
      nextCheck = now + 0.008
      if visible?() == true {
        CGDisplayShowCursor(0)
        hidden = CGDisplayHideCursor(0) == .success
      }
    }

    let p = NSEvent.mouseLocation
    let left = (NSEvent.pressedMouseButtons & 1 != 0)
    let wasDragging = dragging
    if left {
      if let start = pressOrigin {
        if hypot(p.x - start.x, p.y - start.y) >= 3 { dragging = true }
      } else {
        pressOrigin = p
      }
    } else {
      dragging = false
      pressOrigin = nil
    }
    if p != previous {
      previous = p
      wakeFromSleep()
    }
    if usesCustomDot && !dragging {
      dot.setFrameOrigin(NSPoint(x: p.x - 12, y: p.y - 12))
      if !dot.isVisible { dot.orderFrontRegardless() }
    } else if dot.isVisible {
      dot.orderOut(nil)
    }

    guard let frame = NSScreen.screens.first(where: { $0.frame.contains(p) })?.frame ?? screen ?? NSScreen.main?.frame else {
      return
    }
    if screen != frame {
      screen = frame
      vfx.setScreenFrame(frame)
      engine.setConfig(cfg.jsonString())
    }

    let action: String
    if dragging { action = "drag" }
    else if wasDragging { action = "drop" }
    else { action = pendingAction }
    let dx = pendingDx, dy = pendingDy
    pendingAction = ""
    pendingDx = 0; pendingDy = 0

    let localX = Double(p.x - frame.minX)
    let localY = Double(frame.maxY - p.y)

    guard let (pet, yarn) = engine.step(
      nowMs: now * 1000.0,
      dt: dt,
      x: localX,
      y: localY,
      width: Double(frame.width),
      height: Double(frame.height),
      action: action,
      dx: Double(dx),
      dy: Double(dy),
      petCommands: &petView.commands,
      yarnCommands: &yarnView.commands
    ) else {
      if let err = engine.lastError { fail(err) }
      return
    }

    // Drain JS -> Swift audio & VFX events
    let events = engine.drainEvents()
    for ev in events {
      if ev.hasPrefix("sfx:") {
        if cfg.sfxEnabled && !paused && volumeObserver.audible {
          sound.play(event: String(ev.dropFirst(4)), coat: cfg.coat, volume: cfg.sfxVolume)
        }
      } else if ev.hasPrefix("vfx:") {
        vfx.handleEvent(ev, screenFrame: frame)
      }
    }
    vfx.step(dt: CGFloat(dt))

    // Atomically move & draw tiny 300×300 native windows inside a disabled CATransaction
    CATransaction.begin()
    CATransaction.setDisableActions(true)

    let petOrigin = NSPoint(x: frame.minX + pet.originX, y: frame.maxY - pet.originY - 300.0)
    if petOrigin != petPanel.frame.origin {
      petPanel.setFrameOrigin(petOrigin)
    }
    petView.needsDisplay = true
    petView.displayIfNeeded()
    if !petPanel.isVisible {
      petPanel.orderFrontRegardless()
    }

    // Yarn window + 2.5D depth sorting
    if yarn.visible {
      let yOrigin = NSPoint(x: frame.minX + yarn.originX, y: frame.maxY - yarn.originY - 300.0)
      if yOrigin != yarnPanel.frame.origin {
        yarnPanel.setFrameOrigin(yOrigin)
      }
      yarnView.needsDisplay = true
      yarnView.displayIfNeeded()
      if !yarnPanel.isVisible || lastYarnBehind != yarn.behindPet {
        lastYarnBehind = yarn.behindPet
        yarnPanel.order(yarn.behindPet ? .below : .above, relativeTo: petPanel.windowNumber)
      }
    } else if yarnPanel.isVisible {
      yarnPanel.orderOut(nil)
      lastYarnBehind = nil
    }

    CATransaction.commit()

    if !drawn {
      drawn = true
      if !keepPointer && supported && !hidden {
        hidden = CGDisplayHideCursor(0) == .success
      }
    }

    if pet.sleeping != isSleeping {
      isSleeping = pet.sleeping
      configureRate()
    }

    // Lightweight tooltip FPS counter every 3s
    if fpsStart == 0 { fpsStart = now }
    fpsCount += 1
    if now - fpsStart >= 3.0 {
      let fps = Double(fpsCount) / (now - fpsStart)
      let modeTag = isSleeping ? "sleep" : (cfg.lowPower ? "60fps" : "auto")
      status.button?.toolTip = String(format: "PetCursor Native · %.1f fps (%@)", fps, modeTag)
      fpsStart = now
      fpsCount = 0
    }
  }

  func fail(_ error: String) {
    NSLog("PetCursor: %@", error)
    paused = true
    restore()
    menu()
    status.button?.toolTip = error
  }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.run()
