import AVFoundation
// video-schleife.swift <quelle.mov> <clip1> <start1> <clip2> <start2> ...
// Setzt aus einzelnen Clips die Quelle für video-ausschnitt.swift zusammen: 1280 × 720, 25 fps, ProRes.
// Je Einstellung 2 s, Überblendung in den letzten 0,6 s. Jede Einstellung nutzt 2,6 s ihres Clips ab <start> (Sekunden).
// Die erste Einstellung blendet am Ende wieder über die letzte ein, damit die Schleife ohne Sprung läuft.
// Clips werden auf volle Höhe skaliert und mittig gesetzt; Wasserzeichen bleiben, wie sie sind.
let a = CommandLine.arguments
guard a.count >= 6, (a.count - 2) % 2 == 0 else {
  print("Aufruf: swift video-schleife.swift QUELLE.mov CLIP1 START1 CLIP2 START2 ..."); exit(1)
}
let out = URL(fileURLWithPath: a[1])
var clips: [(AVURLAsset, Double)] = []
var i = 2
while i + 1 < a.count { clips.append((AVURLAsset(url: URL(fileURLWithPath: a[i])), Double(a[i + 1])!)); i += 2 }
let n = clips.count
let shot = 2.0, fade = 0.6, W = 1280.0, H = 720.0
func T(_ s: Double) -> CMTime { CMTime(seconds: s, preferredTimescale: 600) }

// Drei Spuren: gerade Einstellungen auf 0, ungerade auf 1, der Rückweg zur ersten am Ende auf 2
let comp = AVMutableComposition()
let spuren = (0..<3).map { _ in comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)! }
var lage: [CGAffineTransform] = []
for (k, (asset, s)) in clips.enumerated() {
  let src = asset.tracks(withMediaType: .video)[0]
  let g = src.naturalSize
  let f = max(W / g.width, H / g.height)
  lage.append(src.preferredTransform
    .concatenating(CGAffineTransform(scaleX: f, y: f))
    .concatenating(CGAffineTransform(translationX: (W - g.width * f) / 2, y: (H - g.height * f) / 2)))
  if k == 0 {
    try! spuren[0].insertTimeRange(CMTimeRange(start: T(s + fade), duration: T(shot)), of: src, at: .zero)
    try! spuren[2].insertTimeRange(CMTimeRange(start: T(s), duration: T(fade)), of: src, at: T(Double(n) * shot - fade))
  } else {
    try! spuren[k % 2].insertTimeRange(CMTimeRange(start: T(s), duration: T(shot + fade)), of: src, at: T(Double(k) * shot - fade))
  }
}

func schicht(_ k: Int, spur: Int, einblenden: CMTimeRange? = nil) -> AVMutableVideoCompositionLayerInstruction {
  let li = AVMutableVideoCompositionLayerInstruction(assetTrack: spuren[spur])
  li.setTransform(lage[k], at: .zero)
  if let r = einblenden { li.setOpacityRamp(fromStartOpacity: 0, toEndOpacity: 1, timeRange: r) }
  return li
}
var anweisungen: [AVMutableVideoCompositionInstruction] = []
func anweisung(_ von: Double, _ bis: Double, _ schichten: [AVMutableVideoCompositionLayerInstruction]) {
  let ins = AVMutableVideoCompositionInstruction()
  ins.timeRange = CMTimeRange(start: T(von), end: T(bis))
  ins.layerInstructions = schichten
  anweisungen.append(ins)
}
for k in 0..<n {
  let start = Double(k) * shot
  anweisung(start, start + shot - fade, [schicht(k, spur: k % 2)])
  let r = CMTimeRange(start: T(start + shot - fade), end: T(start + shot))
  let naechste = k + 1 < n ? schicht(k + 1, spur: (k + 1) % 2, einblenden: r) : schicht(0, spur: 2, einblenden: r)
  anweisung(start + shot - fade, start + shot, [naechste, schicht(k, spur: k % 2)])
}
let vc = AVMutableVideoComposition()
vc.instructions = anweisungen
vc.renderSize = CGSize(width: W, height: H)
vc.frameDuration = CMTime(value: 1, timescale: 25)
guard vc.isValid(for: comp, timeRange: CMTimeRange(start: .zero, duration: comp.duration), validationDelegate: nil) else {
  print("FEHLER: Zusammenstellung ungültig (Clip zu kurz für Start + 2,6 s?)"); exit(1)
}

let reader = try! AVAssetReader(asset: comp)
reader.timeRange = CMTimeRange(start: .zero, duration: T(Double(n) * shot))
let rout = AVAssetReaderVideoCompositionOutput(videoTracks: spuren, videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
rout.videoComposition = vc
reader.add(rout)
try? FileManager.default.removeItem(at: out)
let writer = try! AVAssetWriter(outputURL: out, fileType: .mov)
let win = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.proRes422, AVVideoWidthKey: Int(W), AVVideoHeightKey: Int(H),
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
    AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
])
win.expectsMediaDataInRealTime = false
writer.add(win)
reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)
let q = DispatchQueue(label: "w")
let done = DispatchSemaphore(value: 0)
var bilder = 0
win.requestMediaDataWhenReady(on: q) {
  while win.isReadyForMoreMediaData {
    if let sb = rout.copyNextSampleBuffer() { win.append(sb); bilder += 1 }
    else { win.markAsFinished(); writer.finishWriting { done.signal() }; return }
  }
}
done.wait()
if writer.status != .completed || bilder == 0 { print("FEHLER", writer.error as Any, reader.error as Any); exit(1) }
print(out.lastPathComponent, Int(W), "x", Int(H), bilder, "Bilder,", Double(n) * shot, "s")
