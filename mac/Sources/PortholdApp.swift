import SwiftUI

@main
struct PortholdApp: App {
  var body: some Scene {
    WindowGroup("Porthold") {
      SheetView()
        .frame(minWidth: 860, minHeight: 560)
        .preferredColorScheme(.dark)
    }
    .defaultSize(width: 980, height: 720)
  }
}
