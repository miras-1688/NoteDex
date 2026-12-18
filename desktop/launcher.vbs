' NoteDex · 世界纸币图鉴 —— Windows 桌面启动器
' 双击后以 Edge / Chrome 的「应用窗口」模式打开 NoteDex（像独立桌面 App，无地址栏），
' 与浏览器共用存储，所以你的收藏记录、云同步登录状态都在。
' 想改地址（例如改成自建的 GitHub Pages），改下面的 url 即可。
Option Explicit

Dim sh, fso, url, edge, chrome
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
url = "https://miras-1688.github.io/NoteDex/"

Function PickExe(paths)
  Dim i, p
  PickExe = ""
  For i = 0 To UBound(paths)
    p = sh.ExpandEnvironmentStrings(paths(i))
    If fso.FileExists(p) Then
      PickExe = p
      Exit Function
    End If
  Next
End Function

edge = PickExe(Array( _
  "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", _
  "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe", _
  "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"))
chrome = PickExe(Array( _
  "%ProgramFiles%\Google\Chrome\Application\chrome.exe", _
  "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", _
  "%LocalAppData%\Google\Chrome\Application\chrome.exe"))

If edge <> "" Then
  sh.Run """" & edge & """ --app=" & url & " --window-size=1180,900", 1, False
ElseIf chrome <> "" Then
  sh.Run """" & chrome & """ --app=" & url & " --window-size=1180,900", 1, False
Else
  sh.Run """" & url & """", 1, False
End If
