// The engine of Safari, driven from Node: one command as JSON on each line in, one answer on each line out.
// The window is never shown. The program ends by itself when Node closes the pipe.
import AppKit
import WebKit

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let settings = WKWebViewConfiguration()
settings.websiteDataStore = .nonPersistent()
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1200, height: 900), configuration: settings)
let window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
window.contentView = view
window.setFrameOrigin(NSPoint(x: -20000, y: -20000))

func answer(_ value: Any?, error: String? = nil) {
  let line = error == nil ? ["value": value ?? NSNull()] : ["error": error!]
  FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject: line) + Data([10]))
}

final class Watcher: NSObject, WKNavigationDelegate {
  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) { answer(true) }
}
let watcher = Watcher()
view.navigationDelegate = watcher

func act(_ command: [String: Any]) {
  switch command["do"] as! String {
  case "open":
    let file = URL(string: command["address"] as! String)!
    view.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
  case "size":
    window.setContentSize(NSSize(width: command["w"] as! Double, height: command["h"] as! Double))
    answer(true)
  case "run":
    view.callAsyncJavaScript(command["code"] as! String, arguments: [:], in: nil, in: .page) { result in
      switch result {
      case .success(let value): answer(value)
      case .failure(let error): answer(nil, error: "\((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)")
      }
    }
  default: // photo: as many pixels wide as asked for, whatever the screen of this Mac is
    let how = WKSnapshotConfiguration()
    how.afterScreenUpdates = true
    how.snapshotWidth = NSNumber(value: command["pixels"] as! Double / window.backingScaleFactor)
    view.takeSnapshot(with: how) { image, _ in
      let bitmap = image?.tiffRepresentation.flatMap(NSBitmapImageRep.init(data:))
      answer(bitmap?.representation(using: .png, properties: [:])?.base64EncodedString())
    }
  }
}

Thread.detachNewThread {
  while let line = readLine() {
    let command = try! JSONSerialization.jsonObject(with: Data(line.utf8)) as! [String: Any]
    DispatchQueue.main.async { act(command) }
  }
  exit(0)
}
app.run()
