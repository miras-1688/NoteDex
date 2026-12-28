Option Explicit
Dim sh, fso, scriptDir, serverFile, node, url, ver, swPath, ts, re, matches, i, edge, chrome
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
serverFile = fso.BuildPath(scriptDir, "local-server.cjs")
url = "http://127.0.0.1:18765/"
ver = ""
swPath = fso.BuildPath(scriptDir, "..\sw.js")
If fso.FileExists(swPath) Then
  On Error Resume Next
  Set ts = fso.OpenTextFile(swPath, 1)
  Dim contents
  contents = ts.ReadAll
  ts.Close
  Set re = New RegExp
  re.Pattern = "notedex-shell-v([0-9]+)"
  re.IgnoreCase = True
  Set matches = re.Execute(contents)
  If matches.Count > 0 Then ver = matches(0).SubMatches(0)
  On Error GoTo 0
End If
If ver <> "" Then url = url & "?v=" & ver

Function Healthy()
  Dim req
  Healthy = False
  On Error Resume Next
  Set req = CreateObject("WinHttp.WinHttpRequest.5.1")
  req.SetTimeouts 300, 300, 300, 500
  req.Open "GET", "http://127.0.0.1:18765/__notedex_health", False
  req.Send
  If Err.Number = 0 Then
    If req.Status = 200 And req.ResponseText = "notedex-local-v1" Then Healthy = True
  End If
  On Error GoTo 0
End Function

Function PickExe(paths)
  Dim j, p
  PickExe = ""
  For j = 0 To UBound(paths)
    p = sh.ExpandEnvironmentStrings(paths(j))
    If fso.FileExists(p) Then
      PickExe = p
      Exit Function
    End If
  Next
End Function

If Not Healthy() Then
  node = PickExe(Array("%ProgramFiles%\nodejs\node.exe", "%ProgramFiles(x86)%\nodejs\node.exe", "%LocalAppData%\Programs\nodejs\node.exe"))
  If node = "" Then
    MsgBox "Node.js was not found. Please install Node.js or run desktop\local-server.cjs with Node.js.", 48, "NoteDex"
    WScript.Quit 1
  End If
  If Not fso.FileExists(serverFile) Then
    MsgBox "The local NoteDex server file is missing.", 48, "NoteDex"
    WScript.Quit 1
  End If
  sh.Run """" & node & """ """ & serverFile & """", 0, False
  For i = 1 To 30
    WScript.Sleep 200
    If Healthy() Then Exit For
  Next
  If Not Healthy() Then
    MsgBox "Could not start NoteDex on port 18765. Check whether the port is in use.", 48, "NoteDex"
    WScript.Quit 1
  End If
End If

edge = PickExe(Array("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe", "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"))
chrome = PickExe(Array("%ProgramFiles%\Google\Chrome\Application\chrome.exe", "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", "%LocalAppData%\Google\Chrome\Application\chrome.exe"))
If edge <> "" Then
  sh.Run """" & edge & """ --app=" & url & " --window-size=1180,900", 1, False
ElseIf chrome <> "" Then
  sh.Run """" & chrome & """ --app=" & url & " --window-size=1180,900", 1, False
Else
  sh.Run """" & url & """", 1, False
End If
