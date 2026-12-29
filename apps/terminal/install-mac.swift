// Build-time helper. Use the native bundle replacement API at a stable Dock path.
import AppKit

func stop(_ message: String) -> Never {
    fputs("Afterlight: \(message)\n", stderr)
    exit(1)
}

guard CommandLine.arguments.count == 4 else { stop("Run bun run install:mac instead.") }
let staged = URL(fileURLWithPath: CommandLine.arguments[1])
let target = URL(fileURLWithPath: CommandLine.arguments[2])
let identifier = CommandLine.arguments[3]
let files = FileManager.default
guard Bundle(url: staged)?.bundleIdentifier == identifier else { stop("Unexpected application in staging.") }

do {
    if files.fileExists(atPath: target.path) {
        let attributes = try files.attributesOfItem(atPath: target.path)
        guard attributes[.type] as? FileAttributeType == .typeDirectory,
              Bundle(url: target)?.bundleIdentifier == identifier else {
            stop("Refusing to replace an unrelated item at \(target.path).")
        }
        let running = NSRunningApplication.runningApplications(withBundleIdentifier: identifier)
        if running.contains(where: { $0.bundleURL?.resolvingSymlinksInPath().path == target.resolvingSymlinksInPath().path }) {
            stop("Quit the installed Afterlight when your shells are finished, then retry.")
        }
        _ = try files.replaceItemAt(target, withItemAt: staged)
    } else {
        try files.moveItem(at: staged, to: target)
    }
} catch {
    stop(error.localizedDescription)
}
