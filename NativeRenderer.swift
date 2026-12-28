import AppKit
import CoreGraphics
import JavaScriptCore

struct PetFrame {
  var originX: CGFloat = 0
  var originY: CGFloat = 0
  var sleeping: Bool = false
  var stateCode: Int = 0
  var worldX: CGFloat = 0
  var worldY: CGFloat = 0
  var scale: CGFloat = 1
}

struct YarnFrame {
  var visible: Bool = false
  var originX: CGFloat = 0
  var originY: CGFloat = 0
  var behindPet: Bool = true
  var opacity: CGFloat = 1
}

/// Runs cat.js + yarn.js + outfit.js + native_bridge.js directly in-process via JavaScriptCore
/// (zero WKWebView, zero XPC helper processes, zero DOM overhead).
final class MotionEngine {
  private let vm = JSContext()!
  private var fnUpdate: JSValue?
  private var fnBall: JSValue?
  private var fnConfig: JSValue?
  private var fnReset: JSValue?
  private var fnDrain: JSValue?
  private(set) var lastError: String?

  init() {
    vm.exceptionHandler = { [weak self] _, value in
      self?.lastError = value?.toString() ?? "JS error"
    }
    vm.evaluateScript("var window = globalThis;")
    for name in ["cat", "yarn", "outfit", "native_bridge"] {
      guard let url = Bundle.main.url(forResource: name, withExtension: "js"),
            let source = try? String(contentsOf: url, encoding: .utf8)
      else {
        lastError = "Thiếu resource: \(name).js"
        return
      }
      vm.evaluateScript(source, withSourceURL: url)
    }
    fnUpdate = vm.objectForKeyedSubscript("updateFrame")
    fnBall = vm.objectForKeyedSubscript("ballFrame")
    fnConfig = vm.objectForKeyedSubscript("setConfig")
    fnReset = vm.objectForKeyedSubscript("reset")
    fnDrain = vm.objectForKeyedSubscript("drainEvents")
  }

  func setConfig(_ json: String) {
    fnConfig?.call(withArguments: [json])
  }

  func reset() {
    fnReset?.call(withArguments: [])
  }

  func drainEvents() -> [String] {
    guard let arr = fnDrain?.call(withArguments: [])?.toArray() else { return [] }
    return arr.compactMap { $0 as? String }
  }

  private func copyTypedArray(_ value: JSValue?, into target: inout [Double]) -> Bool {
    guard let value, value.isObject,
          let obj = JSValueToObject(vm.jsGlobalContextRef, value.jsValueRef, nil),
          JSValueGetTypedArrayType(vm.jsGlobalContextRef, obj, nil) == kJSTypedArrayTypeFloat64Array,
          let rawPtr = JSObjectGetTypedArrayBytesPtr(vm.jsGlobalContextRef, obj, nil)
    else { return false }
    let capacity = JSObjectGetTypedArrayLength(vm.jsGlobalContextRef, obj, nil)
    guard capacity >= 8 else { return false }
    let doubles = rawPtr.assumingMemoryBound(to: Double.self)
    let count = Int(doubles[0])
    guard count >= 8 && count <= capacity else { return false }
    target.removeAll(keepingCapacity: true)
    target.append(contentsOf: UnsafeBufferPointer(start: doubles, count: count))
    return true
  }

  func step(
    nowMs: Double,
    dt: Double,
    x: Double,
    y: Double,
    width: Double,
    height: Double,
    action: String,
    dx: Double,
    dy: Double,
    petCommands: inout [Double],
    yarnCommands: inout [Double]
  ) -> (PetFrame, YarnFrame)? {
    guard lastError == nil,
          let petVal = fnUpdate?.call(withArguments: [nowMs, dt, x, y, width, height, action, dx, dy]),
          copyTypedArray(petVal, into: &petCommands)
    else { return nil }

    let pet = PetFrame(
      originX: CGFloat(petCommands[1]),
      originY: CGFloat(petCommands[2]),
      sleeping: petCommands[3] > 0.5,
      stateCode: Int(petCommands[4]),
      worldX: CGFloat(petCommands[5]),
      worldY: CGFloat(petCommands[6]),
      scale: CGFloat(petCommands[7])
    )

    var yarn = YarnFrame()
    if let ballVal = fnBall?.call(withArguments: []), copyTypedArray(ballVal, into: &yarnCommands), yarnCommands.count > 8 {
      yarn.visible = true
      yarn.originX = CGFloat(yarnCommands[1])
      yarn.originY = CGFloat(yarnCommands[2])
      yarn.behindPet = yarnCommands[3] > 0.5
      yarn.opacity = CGFloat(yarnCommands[4])
    } else {
      yarnCommands.removeAll(keepingCapacity: true)
    }
    return (pet, yarn)
  }
}

/// Renders compact Canvas2D opcode arrays directly with CoreGraphics on a tiny 300×300 layer.
final class VectorCanvasView: NSView {
  var commands = [Double]() {
    didSet { needsDisplay = true }
  }
  override var isFlipped: Bool { true }
  override var isOpaque: Bool { false }

  override func draw(_ dirtyRect: NSRect) {
    guard let g = NSGraphicsContext.current?.cgContext else { return }
    g.clear(bounds)
    guard commands.count > 8 else { return }

    g.saveGState()
    defer { g.restoreGState() }
    g.setLineCap(.round)
    g.setLineJoin(.round)

    var path = CGMutablePath()
    var i = 8
    let total = commands.count

    @inline(__always) func read() -> CGFloat {
      defer { i += 1 }
      return i < total ? CGFloat(commands[i]) : 0
    }
    @inline(__always) func pt() -> CGPoint {
      CGPoint(x: read(), y: read())
    }
    @inline(__always) func setColor(stroke: Bool) {
      let rgb = Int(read())
      let alpha = max(0, min(1, read()))
      let r = CGFloat((rgb >> 16) & 255) / 255.0
      let gr = CGFloat((rgb >> 8) & 255) / 255.0
      let b = CGFloat(rgb & 255) / 255.0
      if stroke {
        g.setStrokeColor(red: r, green: gr, blue: b, alpha: alpha)
      } else {
        g.setFillColor(red: r, green: gr, blue: b, alpha: alpha)
      }
    }

    while i < total {
      let op = Int(read())
      switch op {
      case 1: g.saveGState()
      case 2: g.restoreGState()
      case 3:
        let tx = read(), ty = read()
        g.translateBy(x: tx, y: ty)
      case 4:
        let sx = read(), sy = read()
        g.scaleBy(x: sx, y: sy)
      case 5:
        g.rotate(by: read())
      case 6:
        let a = read(), b = read(), c = read(), d = read(), tx = read(), ty = read()
        g.concatenate(CGAffineTransform(a: a, b: b, c: c, d: d, tx: tx, ty: ty))
      case 7:
        path = CGMutablePath()
      case 8:
        path.move(to: pt())
      case 9:
        path.addLine(to: pt())
      case 10:
        path.closeSubpath()
      case 11:
        let c = pt(), end = pt()
        path.addQuadCurve(to: end, control: c)
      case 12:
        let c1 = pt(), c2 = pt(), end = pt()
        path.addCurve(to: end, control1: c1, control2: c2)
      case 13:
        let center = pt(), radius = read(), start = read(), end = read(), ccw = read() != 0
        if abs(end - start) >= 2 * .pi - 0.0001 {
          path.addEllipse(in: CGRect(x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2))
        } else {
          path.addArc(center: center, radius: radius, startAngle: start, endAngle: end, clockwise: ccw)
        }
      case 14:
        let c = pt(), rx = read(), ry = read(), angle = read()
        path.addEllipse(
          in: CGRect(x: -rx, y: -ry, width: rx * 2, height: ry * 2),
          transform: CGAffineTransform(translationX: c.x, y: c.y).rotated(by: angle)
        )
      case 15:
        let rule: CGPathFillRule = read() == 1 ? .evenOdd : .winding
        g.addPath(path)
        g.clip(using: rule)
      case 16:
        let rule: CGPathFillRule = read() == 1 ? .evenOdd : .winding
        setColor(stroke: false)
        g.addPath(path)
        g.fillPath(using: rule)
      case 17:
        g.setLineWidth(read())
        setColor(stroke: true)
        g.addPath(path)
        g.strokePath()
      case 18:
        let x = read(), y = read(), w = read(), h = read()
        path.addRect(CGRect(x: x, y: y, width: w, height: h))
      case 19:
        let x = read(), y = read(), w = read(), h = read(), r = read()
        let maxR = max(0, min(r, min(abs(w), abs(h)) * 0.5))
        path.addRoundedRect(in: CGRect(x: x, y: y, width: w, height: h), cornerWidth: maxR, cornerHeight: maxR)
      default:
        return
      }
    }
  }
}
