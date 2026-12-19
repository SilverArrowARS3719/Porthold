Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("Wscript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
node = "node"
pathFile = folder & "\node-path.txt"
If fso.FileExists(pathFile) Then
  Set file = fso.OpenTextFile(pathFile, 1)
  saved = Trim(file.ReadAll)
  file.Close
  If fso.FileExists(saved) Then node = saved
End If
shell.CurrentDirectory = folder
shell.Run """" & node & """ """ & folder & "\launch.mjs"" --serve", 0, False
