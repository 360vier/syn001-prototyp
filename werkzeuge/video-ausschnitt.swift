import AVFoundation
import AppKit
// reframe.swift <in> <out.mp4> <cropW> <cropH> <outW> <outH> <bitrate> <x0,x1,...,x6> [y]
// Je Einstellung (2 s) ein eigener Ausschnitt; in den Überblendungen (letzte 0,6 s jeder
// Einstellung) schwenkt der Ausschnitt weich zur nächsten Position. Am Ende zurück auf x0 → nahtlose Schleife.
let a = CommandLine.arguments
let src = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let outURL = URL(fileURLWithPath: a[2])
let cropW = Double(a[3])!, cropH = Double(a[4])!, outW = Int(a[5])!, outH = Int(a[6])!
let bitrate = Int(a[7])!
let xs = a[8].split(separator: ",").map { Double($0)! }
let y = a.count > 9 ? Double(a[9])! : 0
let track = src.tracks(withMediaType: .video)[0]
let dur = src.duration
let scale = Double(outW) / cropW
func T(_ x: Double) -> CGAffineTransform {
  CGAffineTransform(translationX: -x, y: -y).concatenating(CGAffineTransform(scaleX: scale, y: scale))
}
let li = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
li.setTransform(T(xs[0]), at: .zero)
let shot = 2.0, fade = 0.6, steps = 8
func ease(_ t: Double) -> Double { t < 0.5 ? 4*t*t*t : 1 - pow(-2*t + 2, 3) / 2 }
let ts = CMTimeScale(600)
for k in 1...xs.count {
  let from = xs[k-1], to = xs[k % xs.count]
  let start = Double(k) * shot - fade
  for s in 0..<steps {
    let t0 = Double(s) / Double(steps), t1 = Double(s+1) / Double(steps)
    let r = CMTimeRange(start: CMTime(seconds: start + fade*t0, preferredTimescale: ts), end: CMTime(seconds: start + fade*t1, preferredTimescale: ts))
    li.setTransformRamp(fromStart: T(from + (to-from)*ease(t0)), toEnd: T(from + (to-from)*ease(t1)), timeRange: r)
  }
}
let ins = AVMutableVideoCompositionInstruction()
ins.timeRange = CMTimeRange(start: .zero, duration: dur)
ins.layerInstructions = [li]
let comp = AVMutableVideoComposition()
comp.instructions = [ins]
comp.renderSize = CGSize(width: outW, height: outH)
comp.frameDuration = CMTime(value: 1, timescale: 25)

let reader = try! AVAssetReader(asset: src)
let rout = AVAssetReaderVideoCompositionOutput(videoTracks: [track], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
rout.videoComposition = comp
reader.add(rout)
try? FileManager.default.removeItem(at: outURL)
let writer = try! AVAssetWriter(outputURL: outURL, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let win = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: outW, AVVideoHeightKey: outH,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: bitrate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    AVVideoMaxKeyFrameIntervalKey: 50, AVVideoAllowFrameReorderingKey: true,
    AVVideoExpectedSourceFrameRateKey: 25,
  ],
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
    AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
])
win.expectsMediaDataInRealTime = false
writer.add(win)
reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)
let q = DispatchQueue(label: "w")
let done = DispatchSemaphore(value: 0)
win.requestMediaDataWhenReady(on: q) {
  while win.isReadyForMoreMediaData {
    if let sb = rout.copyNextSampleBuffer() { win.append(sb) }
    else { win.markAsFinished(); writer.finishWriting { done.signal() }; return }
  }
}
done.wait()
if writer.status != .completed { print("FEHLER", writer.error as Any, reader.error as Any); exit(1) }
// Standbild (Poster) aus dem ersten Bild
let gen = AVAssetImageGenerator(asset: AVURLAsset(url: outURL))
gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
let img = try! gen.copyCGImage(at: .zero, actualTime: nil)
let jpg = NSBitmapImageRep(cgImage: img).representation(using: .jpeg, properties: [.compressionFactor: 0.82])!
try! jpg.write(to: outURL.deletingPathExtension().appendingPathExtension("jpg"))
let attrs = try! FileManager.default.attributesOfItem(atPath: outURL.path)
print(outURL.lastPathComponent, outW, "x", outH, (attrs[.size] as! Int) / 1024, "KB")
