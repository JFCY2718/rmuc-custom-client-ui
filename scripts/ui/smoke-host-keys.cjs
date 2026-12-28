// Windows-only host input check. PostMessage targets ONLY the focused child
// of this test client's verified main HWND. No desktop/global input injection.
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const script = String.raw`
$ErrorActionPreference='Stop'
$app=Get-Process -Id ([int]$env:CLIENT_DESKTOP_PID)
if($app.Path -ne $env:CLIENT_DESKTOP_EXE){throw "Unexpected path"}
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class ClientKeyProbe {
  [StructLayout(LayoutKind.Sequential)]
  struct GUI { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public int x1,y1,x2,y2; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window, uint mode);
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint id, ref GUI info);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint msg, IntPtr vk, IntPtr bits);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint mode);
  static IntPtr Child(IntPtr main,uint client){
    GUI g=new GUI();
    g.size=Marshal.SizeOf(g);
    uint pid;
    uint thread=GetWindowThreadProcessId(main,out pid);
    if(thread==0 || pid!=client || main!=GetForegroundWindow())throw new Exception("Only the owned foreground window may be tested");
    if(!GetGUIThreadInfo(thread,ref g) || g.focus==IntPtr.Zero || GetAncestor(g.focus,2)!=main)
      throw new Exception("No focused WebView child of owned client");
    return g.focus;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct Point { public int x, y; }
  [StructLayout(LayoutKind.Sequential)]
  struct Rect { public int left, top, right, bottom; }
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window, ref Point point);
  static IntPtr Position(Point p) {
    if (p.x < short.MinValue || p.x > short.MaxValue || p.y < short.MinValue || p.y > short.MaxValue)
      throw new Exception("Coordinates outside Win32 message range");
    return (IntPtr)((p.y << 16) | (p.x & 0xffff));
  }
  static void Click(IntPtr main,uint client,IntPtr child,uint message,int state) {
    Rect rect;
    if (!GetClientRect(child,out rect) || rect.right<20 || rect.bottom<20)
      throw new Exception("No WebView client area");
    Point point=new Point { x=rect.right/2,y=rect.bottom/2 };
    if (message==0x20a && !ClientToScreen(child,ref point)) throw new Exception("No wheel origin");
    if (Child(main,client)!=child || !PostMessage(child,message,(IntPtr)state,Position(point)))
      throw new Exception("WebView mouse target changed");
    Thread.Sleep(120);
  }
  static void Mouse(IntPtr main,uint client,IntPtr child) {
    // WM_*BUTTON* uses client coordinates. WM_MOUSEWHEEL uses screen coordinates.
    // Exercise each button alone, then all three with no other input.
    Click(main,client,child,0x201,1);
    Click(main,client,child,0x202,0);
    Click(main,client,child,0x204,2);
    Click(main,client,child,0x205,0);
    Click(main,client,child,0x207,16);
    Click(main,client,child,0x208,0);
    Click(main,client,child,0x201,1);
    Click(main,client,child,0x204,3);
    Click(main,client,child,0x207,19);
    Click(main,client,child,0x208,3);
    Click(main,client,child,0x205,1);
    Click(main,client,child,0x202,0);
    Click(main,client,child,0x20a,120<<16);
    Click(main,client,child,0x20a,-120<<16);
  }
  static void Key(IntPtr main,uint client,IntPtr child,uint vk,bool down) {
    int action=1|((int)MapVirtualKey(vk,0)<<16);
    if(!down) action|=unchecked((int)0xc0000000);
    if(Child(main,client)!=child || !PostMessage(child,down?0x100u:0x101u,(IntPtr)vk,(IntPtr)action))
      throw new Exception("WebView key target changed");
    Thread.Sleep(95);
  }
  public static void Press(IntPtr main,uint client) {
    IntPtr child=Child(main,client);
    uint childPid;
    GetWindowThreadProcessId(child,out childPid);
    Console.WriteLine("Owned main: "+main+" focused child: "+child+" pid "+childPid);
    Key(main,client,child,0x77,true); // F8
    Key(main,client,child,0x77,false);
    Thread.Sleep(300);
    // F5 is deliberately sent between A and D. It must not reload the page.
    foreach(uint vk in new uint[] {
      0x57,0x53,0x41,0x74,0x44,0x10,0x11,0x51,0x45,0x52,0x46,0x47,0x5a,0x58,0x43,0x56,0x42
    }) {
      Key(main,client,child,vk,true);
      Key(main,client,child,vk,false);
    }
    foreach(uint vk in new uint[]{0x52,0x46}) {
      Key(main,client,child,0x11,true);
      Key(main,client,child,vk,true);
      Key(main,client,child,vk,false);
      Key(main,client,child,0x11,false);
    }
    Mouse(main,client,child);
    Key(main,client,child,0x79,true); // F10
    Key(main,client,child,0x79,false);
  }
}
"@
[ClientKeyProbe]::Press($app.MainWindowHandle,$app.Id)
`;
desktop(async ({ page, arm, connect, disconnect }) => {
  const peer = await connect();
  await arm({ keyboard: true });

  const nav = [];
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) nav.push(f.url());
  });
  const { stdout } = await promisify(execFile)(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true }
  );
  console.log(stdout.trim(), "navigation", nav.length, "roles", peer.clients);
  await delay(300);
  const packets = peer.packets;
  const changes = (select) =>
    packets
      .map(({ data }) => select(data))
      .filter((value, index, list) => !index || value !== list[index - 1]);
  const keys = changes((d) => d.keyboard_value);
  const mouse = changes(
    (d) =>
      Number(d.left_button_down) + 2 * Number(d.right_button_down) + 4 * Number(d.mid_button_down)
  );
  const wheel = packets.map(({ data }) => data.mouse_z).filter((value) => value !== 0);
  console.log(
    "Host key transitions",
    keys.join(" "),
    "buttons",
    mouse.join(" "),
    "wheel",
    wheel.join(" ")
  );
  assert.deepEqual(nav, [], "F5 must not reload an operator screen");
  assert.deepEqual(keys, [
    0,
    ...Array.from({ length: 16 }, (_, i) => [1 << i, 0]).flat(),
    32,
    288,
    32,
    0,
    32,
    544,
    32,
    0,
  ]);
  assert.deepEqual(mouse, [0, 1, 0, 2, 0, 4, 0, 1, 3, 7, 3, 1, 0]);
  assert.equal(wheel.length, 2);
  assert(wheel[0] > 0 && wheel[1] < 0 && wheel[0] === -wheel[1]);
  assert(
    packets.every((p) => p.topic === "KeyboardMouseControl" && p.qos === 1 && !p.retain && !p.dup)
  );
  await until(async () => await page.locator(".pilot-arm:not(.granted)").isVisible(), "native F10");
  const end = packets.length;
  assert.deepEqual(packets.at(-1).data, neutral);
  await delay(220);
  assert.equal(packets.length, end);
  await disconnect();
  console.log(
    "PASS targeted Win32 F8, all 16 key bits, F5 reload prevention, Ctrl with R/F, three mouse buttons, signed wheel and F10 release on a real WebView2 child"
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
