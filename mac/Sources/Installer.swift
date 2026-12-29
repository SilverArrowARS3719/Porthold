import Foundation

struct InstalledServer {
  let folder: URL
  let node: String
  let replaced: Bool
}

enum Installer {
  static let entries = ["server.js", "keepr.mjs", "launch.mjs", "package.json", "lib", "public"]

  /// Puts the server files from inside Porthold.app into ~/Applications/Porthold,
  /// the folder every AI rule points at.
  static func install(resources: URL, bundledNode: URL, home: URL) throws -> InstalledServer {
    let fm = FileManager.default
    let folder = home.appendingPathComponent("Applications").appendingPathComponent("Porthold")
    let node = folder.appendingPathComponent("node")
    let stampFile = folder.appendingPathComponent("build-id.txt")
    let stamp = (try? String(contentsOf: resources.appendingPathComponent("build-id.txt"), encoding: .utf8)) ?? "1"
    let current = try? String(contentsOf: stampFile, encoding: .utf8)

    if current == stamp && fm.isExecutableFile(atPath: node.path) && fm.fileExists(atPath: folder.appendingPathComponent("server.js").path) {
      return InstalledServer(folder: folder, node: node.path, replaced: false)
    }

    try fm.createDirectory(at: folder, withIntermediateDirectories: true)
    stopOldServer()
    for name in entries {
      try replace(folder.appendingPathComponent(name), with: resources.appendingPathComponent(name))
    }
    try replace(node, with: bundledNode)
    _ = run("/usr/bin/xattr", ["-dr", "com.apple.quarantine", folder.path])
    try node.path.write(to: folder.appendingPathComponent("node-path.txt"), atomically: true, encoding: .utf8)
    try stamp.write(to: stampFile, atomically: true, encoding: .utf8)
    writeLaunchAgent(home: home, folder: folder, node: node.path)
    return InstalledServer(folder: folder, node: node.path, replaced: true)
  }

  private static func replace(_ target: URL, with source: URL) throws {
    let fm = FileManager.default
    let staged = target.deletingLastPathComponent().appendingPathComponent(".new-" + target.lastPathComponent)
    try? fm.removeItem(at: staged)
    try fm.copyItem(at: source, to: staged)
    if fm.fileExists(atPath: target.path) { try fm.removeItem(at: target) }
    try fm.moveItem(at: staged, to: target)
  }

  private static func stopOldServer() {
    let output = run("/usr/sbin/lsof", ["-ti", "tcp:24767", "-sTCP:LISTEN"])
    let pids = output.split(separator: "\n").compactMap { Int32($0.trimmingCharacters(in: .whitespaces)) }
    for pid in pids where pid > 1 { kill(pid, SIGTERM) }
    if !pids.isEmpty { Thread.sleep(forTimeInterval: 0.8) }
  }

  /// Keeps the port list available to AIs after a restart.
  private static func writeLaunchAgent(home: URL, folder: URL, node: String) {
    let agents = home.appendingPathComponent("Library").appendingPathComponent("LaunchAgents")
    try? FileManager.default.createDirectory(at: agents, withIntermediateDirectories: true)
    let plist: [String: Any] = [
      "Label": "porthold",
      "RunAtLoad": true,
      "WorkingDirectory": folder.path,
      "ProgramArguments": [node, "launch.mjs", "--serve"],
    ]
    if let data = try? PropertyListSerialization.data(fromPropertyList: plist, format: .xml, options: 0) {
      try? data.write(to: agents.appendingPathComponent("porthold.plist"))
    }
  }

  private static func run(_ tool: String, _ args: [String]) -> String {
    let process = Process()
    let pipe = Pipe()
    process.executableURL = URL(fileURLWithPath: tool)
    process.arguments = args
    process.standardOutput = pipe
    process.standardError = FileHandle.nullDevice
    do { try process.run() } catch { return "" }
    let data = pipe.fileHandleForReading.readDataToEndOfFile()
    process.waitUntilExit()
    return String(data: data, encoding: .utf8) ?? ""
  }
}
