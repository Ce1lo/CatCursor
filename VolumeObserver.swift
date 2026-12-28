import AudioToolbox
import CoreAudio
import Foundation

/// Read-only CoreAudio listener on default output volume & mute (zero microphone permission).
/// Adapted from upstream SpaceX-Vision/CatCursor v1.3.0 Volume.swift.
final class OutputVolumeObserver {
  private let system = AudioObjectID(kAudioObjectSystemObject)
  private var device = AudioObjectID(kAudioObjectUnknown)
  private var controls = [AudioObjectPropertyAddress]()
  private var level: Float32?
  private var route = AudioObjectPropertyAddress(
    mSelector: kAudioHardwarePropertyDefaultOutputDevice,
    mScope: kAudioObjectPropertyScopeGlobal,
    mElement: kAudioObjectPropertyElementMain
  )

  var onChanged: ((Bool) -> Void)?
  private(set) var audible = true

  private lazy var routeChanged: AudioObjectPropertyListenerBlock = { [weak self] _, _ in
    self?.connect()
  }
  private lazy var valueChanged: AudioObjectPropertyListenerBlock = { [weak self] _, _ in
    self?.sample()
  }

  private func read(_ object: AudioObjectID, _ address: AudioObjectPropertyAddress) -> UInt32? {
    var key = address
    var value: UInt32 = 0
    var size: UInt32 = 4
    guard AudioObjectHasProperty(object, &key),
          AudioObjectGetPropertyData(object, &key, 0, nil, &size, &value) == noErr
    else { return nil }
    return value
  }

  func start() {
    AudioObjectAddPropertyListenerBlock(system, &route, .main, routeChanged)
    connect()
  }

  func stop() {
    AudioObjectRemovePropertyListenerBlock(system, &route, .main, routeChanged)
    disconnect()
  }

  private func disconnect() {
    for var key in controls {
      AudioObjectRemovePropertyListenerBlock(device, &key, .main, valueChanged)
    }
    controls.removeAll()
    audible = true
    level = nil
  }

  private func connect() {
    disconnect()
    guard let id = read(system, route), id != kAudioObjectUnknown else { return }
    device = id
    func observe(_ selector: AudioObjectPropertySelector, _ channel: UInt32 = 0) {
      var key = AudioObjectPropertyAddress(
        mSelector: selector, mScope: kAudioDevicePropertyScopeOutput, mElement: channel
      )
      if read(id, key) != nil,
         AudioObjectAddPropertyListenerBlock(id, &key, .main, valueChanged) == noErr
      {
        controls.append(key)
      }
    }
    observe(kAudioHardwareServiceDeviceProperty_VirtualMainVolume)
    observe(kAudioDevicePropertyVolumeScalar)
    observe(kAudioDevicePropertyVolumeScalar, 1)
    observe(kAudioDevicePropertyVolumeScalar, 2)
    observe(kAudioDevicePropertyMute)
    sample()
  }

  private func sample() {
    guard read(system, route) == device else { return }
    var master: Float32?
    var channels = [Float32]()
    var muted = false
    for key in controls {
      guard let bits = read(device, key) else { continue }
      if key.mSelector == kAudioDevicePropertyMute {
        muted = bits != 0
      } else if key.mElement == 0 {
        if master == nil { master = Float32(bitPattern: bits) }
      } else {
        channels.append(Float32(bitPattern: bits))
      }
    }
    let value = master ?? channels.max()
    audible = !muted && (value ?? 1) > 0
    guard let current = value, current.isFinite else { return }
    let old = level
    level = current
    guard let old, abs(old - current) > 0.0001 else { return }
    onChanged?(current > old)
  }
}
