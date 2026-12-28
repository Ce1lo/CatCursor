import AppKit
import CoreGraphics

private func vfxColor(hex: String, alpha: CGFloat = 1.0) -> NSColor {
  let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
  var val: UInt64 = 0
  Scanner(string: clean).scanHexInt64(&val)
  return NSColor(
    srgbRed: CGFloat((val >> 16) & 255) / 255.0,
    green: CGFloat((val >> 8) & 255) / 255.0,
    blue: CGFloat(val & 255) / 255.0,
    alpha: alpha
  )
}

/// Lazy native CoreGraphics VFX overlay.
/// Keeps its NSPanel completely hidden (`orderOut`) whenever no particles are alive → 0% idle CPU/GPU cost!
final class VFXOverlayController {
  struct Ripple { var x, y, maxR, lw, life, dur: CGFloat; var color: NSColor }
  struct Spark { var x, y, vx, vy, r, life, dur: CGFloat; var color: NSColor }
  struct PawPrint { var x, y, angle, size, life, dur: CGFloat; var color: NSColor }
  struct Puff { var x, y, vx, vy, r, life, dur: CGFloat }
  struct FloatItem { var x, y, vx, vy, size, life, dur, rot: CGFloat; var kind: String; var color: NSColor }
  struct Bubble { var x, y, life, dur: CGFloat; var text: String; var color: NSColor }

  let panel: NSPanel
  private let view = VFXView()
  private var currentScreen: NSRect = .zero

  private var ripples = [Ripple]()
  private var sparks = [Spark]()
  private var prints = [PawPrint]()
  private var puffs = [Puff]()
  private var floats = [FloatItem]()
  private var bubbles = [Bubble]()

  var isActive: Bool {
    !ripples.isEmpty || !sparks.isEmpty || !prints.isEmpty || !puffs.isEmpty || !floats.isEmpty || !bubbles.isEmpty
  }

  init() {
    panel = overlay(.zero, level: -2)
    panel.contentView = view
    view.owner = self
  }

  func setScreenFrame(_ frame: NSRect) {
    if currentScreen != frame {
      currentScreen = frame
      panel.setFrame(frame, display: false)
    }
  }

  func clear() {
    ripples.removeAll(); sparks.removeAll(); prints.removeAll()
    puffs.removeAll(); floats.removeAll(); bubbles.removeAll()
    panel.orderOut(nil)
  }

  func handleEvent(_ raw: String, screenFrame: NSRect) {
    setScreenFrame(screenFrame)
    let parts = raw.split(separator: ":", maxSplits: 5).map(String.init)
    guard parts.count >= 2, parts[0] == "vfx" else { return }
    let kind = parts[1]

    switch kind {
    case "click":
      guard parts.count >= 5, let x = Double(parts[2]), let y = Double(parts[3]) else { return }
      let col = vfxColor(hex: parts[4])
      ripples.append(Ripple(x: x, y: y, maxR: 36, lw: 2.5, life: 0, dur: 0.42, color: col))
      for i in 0..<7 {
        let a = (.pi * 2 * Double(i)) / 7.0 + Double.random(in: -0.2...0.2)
        let spd = Double.random(in: 75...165)
        sparks.append(Spark(x: x, y: y, vx: cos(a) * spd, vy: sin(a) * spd, r: Double.random(in: 3...5.5), life: 0, dur: Double.random(in: 0.32...0.48), color: col))
      }
    case "right":
      guard parts.count >= 5, let x = Double(parts[2]), let y = Double(parts[3]) else { return }
      let col = vfxColor(hex: parts[4])
      ripples.append(Ripple(x: x, y: y, maxR: 30, lw: 2.4, life: 0, dur: 0.42, color: .white))
      ripples.append(Ripple(x: x, y: y, maxR: 48, lw: 2.0, life: 0, dur: 0.45, color: col))
      if prints.count >= 40 { prints.removeFirst() }
      prints.append(PawPrint(x: x, y: y, angle: 0, size: 11, life: 0, dur: 1.0, color: col))
    case "both":
      guard parts.count >= 5, let x = Double(parts[2]), let y = Double(parts[3]) else { return }
      let pink = vfxColor(hex: "#FF6B8A")
      ripples.append(Ripple(x: x, y: y, maxR: 46, lw: 2.6, life: 0, dur: 0.45, color: pink))
      if bubbles.count >= 4 { bubbles.removeFirst() }
      bubbles.append(Bubble(x: x, y: y - 48, life: 0, dur: 1.05, text: parts[4], color: pink))
      for _ in 0..<6 {
        floats.append(FloatItem(
          x: x + Double.random(in: -13...13), y: y - 14,
          vx: Double.random(in: -14...14), vy: -Double.random(in: 42...74),
          size: Double.random(in: 11...15), life: 0, dur: 1.05,
          rot: Double.random(in: -0.3...0.3), kind: "heart", color: pink
        ))
      }
    case "bubble":
      guard parts.count >= 6, let x = Double(parts[2]), let y = Double(parts[3]) else { return }
      if bubbles.count >= 4 { bubbles.removeFirst() }
      bubbles.append(Bubble(x: x, y: y - 48, life: 0, dur: 1.05, text: parts[5], color: vfxColor(hex: parts[4])))
    case "trail":
      guard parts.count >= 6, let x = Double(parts[2]), let y = Double(parts[3]), let ang = Double(parts[4]) else { return }
      if prints.count >= 40 { prints.removeFirst() }
      prints.append(PawPrint(x: x, y: y, angle: ang, size: 8.5, life: 0, dur: 0.85, color: vfxColor(hex: parts[5])))
    case "dust":
      guard parts.count >= 4, let x = Double(parts[2]), let y = Double(parts[3]) else { return }
      for _ in 0..<2 {
        puffs.append(Puff(x: x + Double.random(in: -10...10), y: y + Double.random(in: -7...7), vx: Double.random(in: -18...18), vy: -Double.random(in: 15...35), r: Double.random(in: 4...8), life: 0, dur: 0.45))
      }
    case "mood":
      guard parts.count >= 6, let x = Double(parts[3]), let y = Double(parts[4]) else { return }
      if floats.count >= 24 { floats.removeFirst() }
      let mKind = parts[2]
      floats.append(FloatItem(
        x: x + Double.random(in: -13...13), y: y,
        vx: Double.random(in: -14...14), vy: mKind == "star" ? -Double.random(in: 35...60) : -Double.random(in: 42...74),
        size: mKind == "zzz" ? 13 : Double.random(in: 11...15),
        life: 0, dur: mKind == "zzz" ? 1.55 : 1.05,
        rot: Double.random(in: -0.3...0.3), kind: mKind, color: vfxColor(hex: parts[5])
      ))
    default:
      return
    }
    if !panel.isVisible {
      panel.orderFrontRegardless()
    }
  }

  func step(dt: CGFloat) {
    guard isActive else {
      if panel.isVisible { panel.orderOut(nil) }
      return
    }
    ripples = ripples.compactMap { var r = $0; r.life += dt; return r.life < r.dur ? r : nil }
    sparks = sparks.compactMap {
      var s = $0; s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.94; s.vy *= 0.94
      return s.life < s.dur ? s : nil
    }
    prints = prints.compactMap { var p = $0; p.life += dt; return p.life < p.dur ? p : nil }
    puffs = puffs.compactMap {
      var p = $0; p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 10
      return p.life < p.dur ? p : nil
    }
    floats = floats.compactMap {
      var f = $0; f.life += dt; f.x += f.vx * dt; f.y += f.vy * dt
      return f.life < f.dur ? f : nil
    }
    bubbles = bubbles.compactMap { var b = $0; b.life += dt; b.y -= dt * 20; return b.life < b.dur ? b : nil }

    if isActive {
      view.needsDisplay = true
    } else {
      panel.orderOut(nil)
    }
  }

  fileprivate func draw(in g: CGContext, size: CGSize) {
    g.clear(CGRect(origin: .zero, size: size))
    for p in prints {
      let t = p.life / p.dur
      let a = (1 - t) * 0.55
      g.saveGState()
      g.translateBy(x: p.x, y: p.y)
      g.rotate(by: p.angle)
      g.setFillColor(p.color.withAlphaComponent(a).cgColor)
      g.fillEllipse(in: CGRect(x: -p.size * 0.42, y: -p.size * 0.16, width: p.size * 0.84, height: p.size * 0.64))
      for (tx, ty) in [(-0.42, -0.43), (-0.15, -0.65), (0.15, -0.65), (0.42, -0.43)] {
        g.fillEllipse(in: CGRect(x: (tx - 0.17) * p.size, y: (ty - 0.21) * p.size, width: p.size * 0.34, height: p.size * 0.42))
      }
      g.restoreGState()
    }
    for p in puffs {
      let t = p.life / p.dur
      g.setFillColor(NSColor(white: 1.0, alpha: (1 - t) * 0.45).cgColor)
      g.fillEllipse(in: CGRect(x: p.x - p.r, y: p.y - p.r, width: p.r * 2, height: p.r * 2))
    }
    for r in ripples {
      let t = r.life / r.dur
      let rad = 5 + (r.maxR - 5) * (1 - pow(1 - t, 3))
      g.setStrokeColor(r.color.withAlphaComponent((1 - t) * 0.85).cgColor)
      g.setLineWidth(r.lw * (1 - t * 0.6))
      g.strokeEllipse(in: CGRect(x: r.x - rad, y: r.y - rad, width: rad * 2, height: rad * 2))
    }
    for s in sparks {
      let t = s.life / s.dur
      let rad = max(0.5, s.r * (1 - t * 0.7))
      g.setFillColor(s.color.withAlphaComponent(1 - t).cgColor)
      g.fillEllipse(in: CGRect(x: s.x - rad, y: s.y - rad, width: rad * 2, height: rad * 2))
    }
    for f in floats {
      let t = f.life / f.dur
      let a = t < 0.2 ? t / 0.2 : max(0, 1 - (t - 0.2) / 0.8)
      if f.kind == "zzz" {
        let attrs: [NSAttributedString.Key: Any] = [
          .font: NSFont.systemFont(ofSize: f.size, weight: .bold),
          .foregroundColor: f.color.withAlphaComponent(a)
        ]
        ("Z" as NSString).draw(at: NSPoint(x: f.x, y: f.y), withAttributes: attrs)
      } else if f.kind == "heart" {
        g.saveGState()
        g.translateBy(x: f.x, y: f.y)
        g.setFillColor(f.color.withAlphaComponent(a).cgColor)
        let s = f.size * 0.7
        let path = CGMutablePath()
        path.move(to: CGPoint(x: 0, y: s * 0.35))
        path.addCurve(to: CGPoint(x: 0, y: -s * 0.35), control1: CGPoint(x: -s, y: -s * 0.2), control2: CGPoint(x: -s * 0.55, y: -s * 0.95))
        path.addCurve(to: CGPoint(x: 0, y: s * 0.35), control1: CGPoint(x: s * 0.55, y: -s * 0.95), control2: CGPoint(x: s, y: -s * 0.2))
        g.addPath(path); g.fillPath()
        g.restoreGState()
      } else {
        g.saveGState()
        g.translateBy(x: f.x, y: f.y)
        g.rotate(by: f.rot)
        g.setFillColor(f.color.withAlphaComponent(a).cgColor)
        let r = f.size * 0.55
        g.fillEllipse(in: CGRect(x: -r, y: -r * 0.35, width: r * 2, height: r * 0.7))
        g.fillEllipse(in: CGRect(x: -r * 0.35, y: -r, width: r * 0.7, height: r * 2))
        g.restoreGState()
      }
    }
    for b in bubbles {
      let t = b.life / b.dur
      let a = t < 0.15 ? t / 0.15 : (t > 0.7 ? max(0, (1 - t) / 0.3) : 1.0)
      let attrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.systemFont(ofSize: 12.5, weight: .heavy),
        .foregroundColor: b.color.withAlphaComponent(a)
      ]
      let sz = (b.text as NSString).size(withAttributes: attrs)
      let rect = CGRect(x: b.x - sz.width / 2 - 9, y: b.y - sz.height / 2 - 4, width: sz.width + 18, height: sz.height + 8)
      let pill = CGPath(roundedRect: rect, cornerWidth: rect.height / 2, cornerHeight: rect.height / 2, transform: nil)
      g.setFillColor(NSColor(white: 1.0, alpha: 0.92 * a).cgColor)
      g.addPath(pill); g.fillPath()
      g.setStrokeColor(b.color.withAlphaComponent(0.75 * a).cgColor)
      g.setLineWidth(1.5)
      g.addPath(pill); g.strokePath()
      (b.text as NSString).draw(at: NSPoint(x: rect.minX + 9, y: rect.minY + 4), withAttributes: attrs)
    }
  }

  private final class VFXView: NSView {
    weak var owner: VFXOverlayController?
    override var isFlipped: Bool { true }
    override var isOpaque: Bool { false }
    override func draw(_ dirtyRect: NSRect) {
      guard let g = NSGraphicsContext.current?.cgContext else { return }
      owner?.draw(in: g, size: bounds.size)
    }
  }
}
