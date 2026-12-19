' NoteDex · 世界纸币图鉴 —— Windows 桌面启动器
' 双击后以 Edge / Chrome 的「应用窗口」模式打开 NoteDex（像独立桌面 App，无地址栏），
' 与浏览器共用存储，所以你的收藏记录、云同步登录状态都在。
' 想改地址（例如改成自建的 GitHub Pages），改下面的 url 即可。
'
' 版本自动跟进：每次发版只需改仓库里的 sw.js（CACHE_NAME = "notedex-shell-vNN"），
' 启动器会读取它并把 ?v=NN 拼到地址后面 —— 地址一变，应用窗口就会重新加载到最新版，
' 不会停在旧缓存版本。
Option Explicit

Dim sh, fso, url, edge, chrome, scriptDir, swPath, ver, ts, re, col
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
url = "https://miras-1688.github.io/NoteDex/"

' 从 ../sw.js 读取当前版本号（notedex-shell-vNN）
ver = ""
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
swPath = fso.BuildPath(scriptDir, "..\sw.js")
If fso.FileExists(swPath) Then
  On Error Resume Next
  ts = fso.OpenTextFile(swPath, 1).ReadAll()
  Set re = New RegExp
  re.Pattern = "notedex-shell-v([0-9]+)"
  re.IgnoreCase = True
  Set col = re.Execute(ts)
  If col.Count > 0 Then ver = col(0).SubMatches(0)
  On Error GoTo 0
End If
If ver <> "" Then url = url & "?v=" & ver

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
