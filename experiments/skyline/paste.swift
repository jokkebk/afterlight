import AppKit
let pb = NSPasteboard.withUniqueName()
defer {pb.releaseGlobally()}
for file in CommandLine.arguments.dropFirst() {
 let url = URL(fileURLWithPath:file).absoluteURL
 let png = try Data(contentsOf:url)
 let name = url.lastPathComponent
 func trial(_ key:String, _ bytes:Data?) throws {
  if let d = bytes {
   print(name,key,d.count,d == png)
   try d.write(to: URL(fileURLWithPath:key+"-"+name))
  }else{print("no representation", key)}
 }
 pb.clearContents()
 print(pb.setData(png,forType:.png))
 try trial("raw",pb.data(forType:.png))
 if let img=NSImage(pasteboard:pb), let t=img.tiffRepresentation{
   try trial("bitmap",NSBitmapImageRep(data:t)?.representation(using:.png,properties:[:]))
 }
 pb.clearContents()
 print(pb.writeObjects([NSImage(data:png)!]), pb.types ?? [])
 try trial("image",pb.data(forType:.png))
}
