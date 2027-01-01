import AppKit
import SwiftUI

struct SheetView: View {
  @StateObject private var store = Store()

  var body: some View {
    VStack(spacing: 0) {
      if store.updateAvailable {
        HStack {
          Text("Update available")
            .font(.system(size: 13, weight: .bold))
          Spacer()
          Button("Update") { store.askPassword = true }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(Color(red: 0.953, green: 0.925, blue: 0.875))
        .foregroundStyle(Color(red: 0.110, green: 0.102, blue: 0.086))
      }
      header
      table
      footer
    }
    .sheet(isPresented: $store.showConnect) {
      VStack(alignment: .leading, spacing: 12) {
        Text("Connect your AIs")
          .font(.system(size: 18, weight: .bold))
        Text("Porthold writes a rule for each coding AI on this computer. Where that AI supports MCP, Porthold also adds itself as a local server. Then those AIs ask Porthold for a free port before they start a local website.")
          .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
        ScrollView {
          VStack(alignment: .leading, spacing: 8) {
            ForEach(store.connectAgents) { agent in
              HStack {
                Text(agent.label)
                Spacer()
                Text(agent.found ? "Found here" : "Not found yet")
                  .foregroundStyle(agent.found ? Color(red: 0.878, green: 0.631, blue: 0.353) : Color(red: 0.639, green: 0.596, blue: 0.533))
                Text(agent.connected ? "Connected" : "Needs connect")
                  .foregroundStyle(agent.connected ? Color(red: 0.773, green: 0.824, blue: 0.690) : Color(red: 0.639, green: 0.596, blue: 0.533))
              }
            }
          }
        }
        .frame(maxHeight: 240)
        Text("Add a custom MCP for another coding agent, including Manus. If that agent asks for Custom MCP, copy the JSON from Porthold.")
          .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
        HStack {
          TextField("Agent name", text: $store.customAgent)
            .textFieldStyle(.plain)
            .padding(6)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
          TextField("~/path/to/mcp.json", text: $store.customMcpFile)
            .textFieldStyle(.plain)
            .padding(6)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
          Button("Add agent") { store.addCustomAgent() }
        }
        Text(store.connectNote)
        HStack {
          Button(store.connecting ? "Connecting" : "Connect all") { store.connectAllAis() }
            .disabled(store.connecting)
          Button("Done") { store.finishConnect() }
        }
      }
      .padding(20)
      .frame(width: 460)
    }
    .sheet(isPresented: $store.askPassword) {
      VStack(alignment: .leading, spacing: 12) {
        Text("Update available. Please type in your password to update the app.")
        SecureField("Password", text: $store.password)
        Text(store.updateNote)
        HStack {
          Button("Update") { store.runUpdate() }
          Button("Cancel") { store.askPassword = false }
        }
      }
      .padding(20)
      .frame(width: 360)
    }
    .background(Color(red: 0.078, green: 0.075, blue: 0.067))
    .foregroundStyle(Color(red: 0.953, green: 0.925, blue: 0.875))
    .onAppear { store.start() }
  }

  private var header: some View {
    HStack(alignment: .bottom, spacing: 18) {
      HStack(spacing: 12) {
        if let url = Bundle.main.url(forResource: "logo", withExtension: "png", subdirectory: "public"),
           let image = NSImage(contentsOf: url) {
          Image(nsImage: image)
            .resizable()
            .interpolation(.high)
            .aspectRatio(contentMode: .fit)
            .frame(width: 56, height: 56)
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
        }
        Text("Porthold")
          .font(.system(size: 22, weight: .bold))
          .foregroundStyle(Color(red: 0.961, green: 0.949, blue: 0.925))
      }
      Spacer()
      VStack(alignment: .trailing, spacing: 2) {
        Text("NEXT FREE")
          .font(.system(size: 11, weight: .semibold))
          .tracking(1.4)
          .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
        Text(store.nextFree)
          .font(.system(size: 28, weight: .medium, design: .serif))
      }
      VStack(alignment: .leading, spacing: 4) {
        Text("FIND")
          .font(.system(size: 11, weight: .semibold))
          .tracking(1.4)
          .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
        TextField("Port, AI, or project", text: $store.query)
          .textFieldStyle(.plain)
          .padding(6)
          .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
          .frame(width: 180)
          .onChange(of: store.query) { _ in store.rebuild() }
      }
      HStack(spacing: 6) {
        toggle("All 3000–9999", on: !store.heldOnly) {
          store.heldOnly = false
          store.rebuild()
        }
        toggle("Held only", on: store.heldOnly) {
          store.heldOnly = true
          store.rebuild()
        }
      }
      Button("Connect AIs") {
        store.connectNote = ""
        store.loadConnect(openIfNew: false)
        store.showConnect = true
      }
      .buttonStyle(.plain)
      .padding(.horizontal, 8)
      .padding(.vertical, 6)
      .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
    .overlay(alignment: .bottom) {
      Rectangle().fill(Color(red: 0.769, green: 0.518, blue: 0.114)).frame(height: 3)
    }
  }

  private var table: some View {
    VStack(spacing: 0) {
      row(port: "Port", status: "Status", ai: "AI", project: "Project", purpose: "Purpose", since: "Since", header: true)
        .padding(.trailing, 118)
      ScrollView {
        LazyVStack(spacing: 0) {
          ForEach(store.rows) { item in
            HStack(spacing: 0) {
              row(port: String(item.port), status: item.status, ai: item.ai, project: item.project, purpose: item.purpose, since: item.since, header: false)
              HStack(spacing: 6) {
                if item.status == "Taken" {
                  Button("Name") { store.name(item) }.buttonStyle(.plain)
                }
                if item.claimed {
                  Button("Clear") { store.clear(item) }.buttonStyle(.plain)
                }
              }
              .frame(width: 110, alignment: .trailing)
              .padding(.trailing, 8)
            }
            .background(tint(item.status))
          }
        }
      }
    }
  }

  private var footer: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .bottom, spacing: 10) {
        labeled("AI") {
          Menu {
            ForEach(["Grok Build", "Claude", "Codex", "ChatGPT", "T3 Code", "Antigravity", "Gemini", "Windsurf", "OpenCode", "Cline", "Roo Code", "Continue", "Manus"], id: \.self) { name in
              Button(name) { store.ai = name }
            }
          } label: {
            HStack {
              Text(store.ai)
              Spacer()
              Text("▾")
                .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
            }
            .padding(6)
            .frame(width: 140, alignment: .leading)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
          }
          .menuStyle(.borderlessButton)
        }
        labeled("Project") {
          TextField("Project name", text: $store.project)
            .textFieldStyle(.plain)
            .padding(6)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
            .frame(width: 180)
        }
        labeled("Purpose") {
          TextField("What it is for", text: $store.purpose)
            .textFieldStyle(.plain)
            .padding(6)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
            .frame(width: 180)
        }
        labeled("Port") {
          TextField("Next free", text: $store.port)
            .textFieldStyle(.plain)
            .padding(6)
            .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
            .frame(width: 90)
        }
        Button("Log it") { store.logPort() }
          .buttonStyle(.plain)
          .padding(.horizontal, 12)
          .padding(.vertical, 7)
          .background(Color(red: 0.953, green: 0.925, blue: 0.875))
          .foregroundStyle(Color(red: 0.110, green: 0.102, blue: 0.086))
      }
      Text(store.note)
        .foregroundStyle(store.noteKind == "error" ? Color(red: 0.890, green: 0.427, blue: 0.345) : Color(red: 0.773, green: 0.824, blue: 0.690))
        .frame(minHeight: 18, alignment: .leading)
      Text(store.summary)
        .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
      HStack {
        Text("Each AI may hold at most 3 ports. Clear a port here when another project should use it.")
          .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
        Spacer()
        Text("Porthold™ 2027")
          .foregroundStyle(Color(red: 0.788, green: 0.753, blue: 0.698))
      }
    }
    .padding(14)
  }

  private func labeled(_ title: String, @ViewBuilder field: () -> some View) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(title.uppercased())
        .font(.system(size: 11, weight: .semibold))
        .tracking(1.4)
        .foregroundStyle(Color(red: 0.639, green: 0.596, blue: 0.533))
      field()
    }
  }

  private func toggle(_ title: String, on: Bool, action: @escaping () -> Void) -> some View {
    Button(title, action: action)
      .buttonStyle(.plain)
      .padding(.horizontal, 8)
      .padding(.vertical, 6)
      .background(on ? Color(red: 0.953, green: 0.925, blue: 0.875) : Color.clear)
      .foregroundStyle(on ? Color(red: 0.110, green: 0.102, blue: 0.086) : Color(red: 0.953, green: 0.925, blue: 0.875))
      .overlay(Rectangle().stroke(Color(red: 0.227, green: 0.204, blue: 0.173)))
  }

  private func row(port: String, status: String, ai: String, project: String, purpose: String, since: String, header: Bool) -> some View {
    HStack(spacing: 0) {
      cell(port, width: 72, header: header)
      cell(status, width: 100, header: header)
      cell(ai, width: 120, header: header)
      cell(project, width: nil, header: header)
      cell(purpose, width: 160, header: header)
      cell(since, width: 80, header: header)
    }
    .font(header ? .system(size: 11, weight: .bold) : .system(size: 13))
    .foregroundStyle(header ? Color(red: 0.639, green: 0.596, blue: 0.533) : Color(red: 0.953, green: 0.925, blue: 0.875))
  }

  private func cell(_ text: String, width: CGFloat?, header: Bool) -> some View {
    Text(text)
      .lineLimit(1)
      .frame(maxWidth: width == nil ? .infinity : width, alignment: .leading)
      .frame(width: width, alignment: .leading)
      .padding(.horizontal, 8)
      .frame(height: 30)
      .overlay(alignment: .bottom) { Rectangle().fill(Color(red: 0.180, green: 0.165, blue: 0.141)).frame(height: 1) }
  }

  private func tint(_ status: String) -> Color {
    if status == "In use" { return Color(red: 0.769, green: 0.518, blue: 0.114).opacity(0.14) }
    if status == "Held" { return Color(red: 0.651, green: 0.518, blue: 0.227).opacity(0.12) }
    if status == "Taken" { return Color(red: 0.725, green: 0.294, blue: 0.227).opacity(0.12) }
    return Color.clear
  }
}
