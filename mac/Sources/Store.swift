import Foundation

struct Claim: Decodable {
  var ai: String
  var project: String
  var purpose: String?
  var claimedAt: String?
}

struct Owner: Decodable {
  var port: Int
  var ai: String?
  var project: String?
  var purpose: String?
}

struct PortState: Decodable {
  var nextFree: Int?
  var listening: [Int]
  var claims: [String: Claim]
  var owners: [Owner]?
  var portMin: Int
  var portMax: Int
}

struct ClaimReply: Decodable {
  var ok: Bool
  var message: String?
  var error: String?
  var port: Int?
}

struct ConnectAgent: Decodable, Identifiable {
  var id: String { label }
  var label: String
  var found: Bool
  var connected: Bool
}

struct ConnectBoard: Decodable {
  var ok: Bool?
  var seen: Bool?
  var agents: [ConnectAgent]?
  var error: String?
}

struct SheetRow: Identifiable {
  var id: Int { port }
  var port: Int
  var status: String
  var ai: String
  var project: String
  var purpose: String
  var since: String
  var claimed: Bool
}

@MainActor
final class Store: ObservableObject {
  @Published var rows: [SheetRow] = []
  @Published var nextFree = "—"
  @Published var summary = "Opening Porthold…"
  @Published var note = ""
  @Published var noteKind = ""
  @Published var query = ""
  @Published var heldOnly = false
  @Published var ai = "Grok Build"
  @Published var project = ""
  @Published var purpose = ""
  @Published var port = ""
  @Published var updateAvailable = false
  @Published var askPassword = false
  @Published var password = ""
  @Published var updateNote = ""
  @Published var showConnect = false
  @Published var connectAgents: [ConnectAgent] = []
  @Published var connectNote = ""
  @Published var connecting = false
  @Published var customAgent = ""
  @Published var customMcpFile = ""

  private let base = URL(string: "http://127.0.0.1:24767")!
  private var state: PortState?
  private var timer: Timer?

  func start() {
    Task { await ensureServer() }
    refresh()
    checkUpdate()
    loadConnect(openIfNew: true)
    timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
      Task { @MainActor in self?.refresh() }
    }
  }

  func refresh() {
    Task {
      do {
        let (data, response) = try await URLSession.shared.data(from: base.appending(path: "api/state"))
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        state = try JSONDecoder().decode(PortState.self, from: data)
        rebuild()
      } catch {
        if state != nil { summary = "Porthold isn't answering." }
      }
    }
  }

  func rebuild() {
    guard let state else { return }
    let listening = Set(state.listening)
    let owners = Dictionary(uniqueKeysWithValues: (state.owners ?? []).map { ($0.port, $0) })
    let needle = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    var free = 0, inUse = 0, reserved = 0, occupied = 0
    var next: [SheetRow] = []
    for port in state.portMin...state.portMax {
      let claim = state.claims[String(port)]
      let owner = owners[port]
      let up = listening.contains(port)
      let status: String
      if claim != nil && up { status = "In use" }
      else if claim != nil { status = "Held" }
      else if up { status = "Taken" }
      else { status = "Free" }
      if status == "Free" { free += 1 }
      else if status == "In use" { inUse += 1 }
      else if status == "Held" { reserved += 1 }
      else { occupied += 1 }
      if heldOnly && status == "Free" { continue }
      let ai = claim?.ai ?? owner?.ai ?? owner?.purpose ?? ""
      let project = claim?.project ?? owner?.project ?? (status == "Taken" ? (owner?.purpose ?? "Listening. Nobody logged this.") : "")
      let purpose = claim?.purpose ?? owner?.purpose ?? ""
      if !needle.isEmpty {
        let hay = "\(port) \(ai) \(project) \(purpose) \(status)".lowercased()
        if !hay.contains(needle) { continue }
      }
      next.append(SheetRow(
        port: port,
        status: status,
        ai: ai,
        project: project,
        purpose: purpose,
        since: clock(claim?.claimedAt),
        claimed: claim != nil
      ))
    }
    rows = next
    nextFree = state.nextFree.map(String.init) ?? "Full"
    summary = "\(free) free · \(inUse) in use · \(reserved) held · \(occupied) taken · showing \(next.count)"
  }

  func logPort() {
    let name = project.trimmingCharacters(in: .whitespacesAndNewlines)
    if name.isEmpty {
      note = "Give it a project name."
      noteKind = "error"
      return
    }
    var body: [String: Any] = ["ai": ai, "project": name, "purpose": purpose.trimmingCharacters(in: .whitespacesAndNewlines)]
    let wanted = port.trimmingCharacters(in: .whitespacesAndNewlines)
    if !wanted.isEmpty { body["port"] = Int(wanted) as Any }
    post("api/claim", body) { [weak self] reply in
      guard let self else { return }
      self.note = reply.message ?? reply.error ?? ""
      self.noteKind = reply.ok ? "ok" : "error"
      if reply.ok {
        self.project = ""
        self.purpose = ""
        self.port = ""
        self.refresh()
      }
    }
  }

  func clear(_ row: SheetRow) {
    post("api/release", ["port": row.port, "ai": row.ai, "force": true]) { [weak self] reply in
      self?.note = reply.message ?? reply.error ?? ""
      self?.noteKind = reply.ok ? "ok" : "error"
      self?.refresh()
    }
  }

  func name(_ row: SheetRow) {
    port = String(row.port)
  }

  func loadConnect(openIfNew: Bool) {
    Task {
      do {
        let (data, _) = try await URLSession.shared.data(from: base.appending(path: "api/connect"))
        let board = try JSONDecoder().decode(ConnectBoard.self, from: data)
        connectAgents = board.agents ?? []
        if openIfNew && board.seen != true { showConnect = true }
      } catch {
        if openIfNew { connectNote = "Porthold could not read the AI connections." }
      }
    }
  }

  func connectAllAis() {
    connecting = true
    connectNote = ""
    Task {
      do {
        var request = URLRequest(url: base.appending(path: "api/connect"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data("{}".utf8)
        let (data, _) = try await URLSession.shared.data(for: request)
        let board = try JSONDecoder().decode(ConnectBoard.self, from: data)
        connectAgents = board.agents ?? []
        let ready = connectAgents.filter(\.connected).count
        connectNote = "\(ready) of \(connectAgents.count) AIs are connected on this computer."
      } catch {
        connectNote = "Porthold did not answer."
      }
      connecting = false
    }
  }

  func addCustomAgent() {
    let label = customAgent.trimmingCharacters(in: .whitespacesAndNewlines)
    if label.isEmpty {
      connectNote = "Name the coding agent."
      return
    }
    connecting = true
    Task {
      do {
        var request = URLRequest(url: base.appending(path: "api/connect/custom"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: [
          "label": label,
          "mcpFile": customMcpFile.trimmingCharacters(in: .whitespacesAndNewlines),
        ])
        let (data, _) = try await URLSession.shared.data(for: request)
        let board = try JSONDecoder().decode(ConnectBoard.self, from: data)
        if board.ok == false {
          connectNote = board.error ?? "Could not add that coding agent."
        } else {
          connectAgents = board.agents ?? []
          connectNote = "\(label) is connected on this computer."
          customAgent = ""
          customMcpFile = ""
        }
      } catch {
        connectNote = "Porthold did not answer."
      }
      connecting = false
    }
  }

  func finishConnect() {
    showConnect = false
    Task {
      var request = URLRequest(url: base.appending(path: "api/connect/seen"))
      request.httpMethod = "POST"
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = Data("{}".utf8)
      _ = try? await URLSession.shared.data(for: request)
    }
  }

  func checkUpdate() {
    Task {
      do {
        let (data, _) = try await URLSession.shared.data(from: base.appending(path: "api/update"))
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        updateAvailable = json?["available"] as? Bool ?? false
      } catch {
        updateAvailable = false
      }
    }
  }

  func runUpdate() {
    if password.isEmpty {
      updateNote = "Please type in your password to update the app."
      return
    }
    updateNote = "Updating…"
    Task {
      do {
        var request = URLRequest(url: base.appending(path: "api/update"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["password": password])
        let (data, _) = try await URLSession.shared.data(for: request)
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        if json?["ok"] as? Bool == true {
          updateNote = json?["message"] as? String ?? "Porthold is updated."
          password = ""
          if json?["updated"] as? Bool == true {
            askPassword = false
            updateAvailable = false
          }
        } else {
          updateNote = json?["error"] as? String ?? "Please type in your password to update the app."
        }
      } catch {
        updateNote = "Porthold did not answer."
      }
    }
  }

  private func post(_ path: String, _ body: [String: Any], done: @escaping (ClaimReply) -> Void) {
    Task {
      do {
        var request = URLRequest(url: base.appending(path: path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, _) = try await URLSession.shared.data(for: request)
        done(try JSONDecoder().decode(ClaimReply.self, from: data))
      } catch {
        done(ClaimReply(ok: false, message: nil, error: "Porthold did not answer.", port: nil))
      }
    }
  }

  private func clock(_ iso: String?) -> String {
    guard let iso, let date = ISO8601DateFormatter.frac.date(from: iso) ?? ISO8601DateFormatter().date(from: iso) else { return "" }
    let format = DateFormatter()
    format.timeStyle = .short
    format.dateStyle = .none
    return format.string(from: date)
  }

  private func ensureServer() async {
    guard let resources = Bundle.main.resourceURL else { return }
    var folder = resources
    var runtime = nodePath()
    let bundled = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/node")
    if FileManager.default.isExecutableFile(atPath: bundled.path) {
      let home = FileManager.default.homeDirectoryForCurrentUser
      let installed = await Task.detached { () -> InstalledServer? in
        try? Installer.install(resources: resources, bundledNode: bundled, home: home)
      }.value
      folder = installed?.folder ?? resources
      runtime = installed?.node ?? bundled.path
    }
    if await answering() { refresh(); return }
    guard let node = runtime else {
      summary = "Porthold needs Node 18 or newer."
      return
    }
    let process = Process()
    process.executableURL = URL(fileURLWithPath: node)
    process.arguments = ["server.js"]
    process.currentDirectoryURL = folder
    process.standardOutput = FileHandle.nullDevice
    process.standardError = FileHandle.nullDevice
    try? process.run()
    for _ in 0..<100 {
      if await answering() { refresh(); return }
      try? await Task.sleep(nanoseconds: 150_000_000)
    }
    summary = "Porthold did not start."
  }

  private func answering() async -> Bool {
    do {
      let (_, response) = try await URLSession.shared.data(from: base)
      return ((response as? HTTPURLResponse)?.statusCode ?? 500) < 500
    } catch {
      return false
    }
  }

  private func nodePath() -> String? {
    if let resources = Bundle.main.resourceURL {
      let saved = resources.appending(path: "node-path.txt")
      if let text = try? String(contentsOf: saved, encoding: .utf8) {
        let path = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if FileManager.default.isExecutableFile(atPath: path) { return path }
      }
    }
    for path in ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/usr/bin/node"] {
      if FileManager.default.isExecutableFile(atPath: path) { return path }
    }
    return nil
  }
}

private extension ISO8601DateFormatter {
  static let frac: ISO8601DateFormatter = {
    let format = ISO8601DateFormatter()
    format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return format
  }()
}
