$ErrorActionPreference = 'Stop'
# Stream Extra v4.8 - per-app desktop audio capture.
# Captures every app that has an audio session EXCEPT the apps the user hid from the stream (e.g. Discord / Chrome),
# using the Windows "process loopback" API (Windows 10 version 2004+). Output: raw float32 stereo 48 kHz PCM on stdout.
# Input (stdin, one command per line):  S|<base64 self exe key>   X|<base64 hidden keys, one per line>   G|<base64 lines 'key<TAB>percent'> (per-app level on the stream, 0-100)   P|1 (pause: no capture, no output)  P|0 (resume)   Q
# v4.7: the helper can be started PAUSED (env SE_CAP_PAUSED=1) so the slow C# compile is done in advance; hiding an app then starts instantly.
# v4.8: every COM method is [PreserveSig] (before, IsSystemSoundsSession() always looked like 'system sound' so NO app session was ever found); per-app stream level (G command).
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace SC {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom {}

  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint);
  }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
  }
  [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionManager2 {
    [PreserveSig] int GetAudioSessionControl(IntPtr a, uint b, out IntPtr c);
    [PreserveSig] int GetSimpleAudioVolume(IntPtr a, uint b, out IntPtr c);
    [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
  }
  [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionEnumerator {
    [PreserveSig] int GetCount(out int count);
    [PreserveSig] int GetSession(int index, out IAudioSessionControl2 session);
  }
  [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl2 {
    [PreserveSig] int GetState(out int state);
    [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
    [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string name, ref Guid ctx);
    [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
    [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid ctx);
    [PreserveSig] int GetGroupingParam(out Guid g);
    [PreserveSig] int SetGroupingParam(ref Guid g, ref Guid ctx);
    [PreserveSig] int RegisterAudioSessionNotification(IntPtr n);
    [PreserveSig] int UnregisterAudioSessionNotification(IntPtr n);
    [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
    [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
    [PreserveSig] int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool opt);
  }

  [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioClient {
    [PreserveSig] int Initialize(int shareMode, int streamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr audioSessionGuid);
    [PreserveSig] int GetBufferSize(out uint n);
    [PreserveSig] int GetStreamLatency(out long l);
    [PreserveSig] int GetCurrentPadding(out uint n);
    [PreserveSig] int IsFormatSupported(int shareMode, IntPtr fmt, out IntPtr closest);
    [PreserveSig] int GetMixFormat(out IntPtr fmt);
    [PreserveSig] int GetDevicePeriod(out long def, out long min);
    [PreserveSig] int Start();
    [PreserveSig] int Stop();
    [PreserveSig] int Reset();
    [PreserveSig] int SetEventHandle(IntPtr h);
    [PreserveSig] int GetService(ref Guid riid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  }
  [ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioCaptureClient {
    [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devPos, out ulong qpc);
    [PreserveSig] int ReleaseBuffer(uint frames);
    [PreserveSig] int GetNextPacketSize(out uint frames);
  }
  [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IActivateAudioInterfaceAsyncOperation {
    [PreserveSig] int GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
  }
  [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IActivateAudioInterfaceCompletionHandler {
    [PreserveSig] int ActivateCompleted(IActivateAudioInterfaceAsyncOperation op);
  }
  [ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAgileObject {}

  class ActHandler : IActivateAudioInterfaceCompletionHandler, IAgileObject {
    public ManualResetEvent Done = new ManualResetEvent(false);
    public IActivateAudioInterfaceAsyncOperation Op;
    public int ActivateCompleted(IActivateAudioInterfaceAsyncOperation op) { Op = op; Done.Set(); return 0; }
  }

  class CapSrc {
    public uint Pid;
    public string Key = "";
    public volatile float Gain = 1f;
    public volatile bool Stop;
    public volatile bool Dead;
    public Thread Th;
    readonly object lk = new object();
    readonly Queue<float[]> q = new Queue<float[]>();
    int off = 0;            // samples already consumed from q.Peek()
    int buffered = 0;       // total buffered samples (interleaved)
    bool primed = false;

    public void Push(float[] b) {
      lock (lk) {
        q.Enqueue(b); buffered += b.Length;
        while (buffered > 48000 * 2 / 3) {            // max ~330 ms: drop oldest (prevents growing delay)
          float[] f = q.Dequeue(); buffered -= (f.Length - off); off = 0;
        }
      }
    }
    // adds 'n' interleaved samples into mix
    public void PullInto(float[] mix, int n) {
      lock (lk) {
        if (!primed) { if (buffered >= 2880) primed = true; else return; }     // 30 ms pre-buffer
        if (buffered < n) { primed = false; }                                   // underrun: re-prime
        int i = 0;
        while (i < n && q.Count > 0) {
          float[] f = q.Peek();
          int avail = f.Length - off, take = Math.Min(avail, n - i);
          float g = Gain;
          for (int k = 0; k < take; k++) mix[i + k] += f[off + k] * g;
          i += take; off += take; buffered -= take;
          if (off >= f.Length) { q.Dequeue(); off = 0; }
        }
      }
    }

    [DllImport("Mmdevapi.dll", PreserveSig = false)]
    static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid riid, IntPtr activationParams, IActivateAudioInterfaceCompletionHandler handler, out IActivateAudioInterfaceAsyncOperation op);

    public void Run() {
      IntPtr par = IntPtr.Zero, pv = IntPtr.Zero, fmt = IntPtr.Zero;
      IAudioClient ac = null;
      try {
        par = Marshal.AllocHGlobal(12);
        Marshal.WriteInt32(par, 0, 1);                    // AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK
        Marshal.WriteInt32(par, 4, (int)Pid);             // target process id (its whole tree)
        Marshal.WriteInt32(par, 8, 0);                    // PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE
        pv = Marshal.AllocHGlobal(24);
        for (int i = 0; i < 24; i++) Marshal.WriteByte(pv, i, 0);
        Marshal.WriteInt16(pv, 0, 65);                    // VT_BLOB
        Marshal.WriteInt32(pv, 8, 12);                    // cbSize
        Marshal.WriteIntPtr(pv, IntPtr.Size == 8 ? 16 : 12, par);

        Guid iidAc = typeof(IAudioClient).GUID;
        ActHandler h = new ActHandler(); IActivateAudioInterfaceAsyncOperation op;
        ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref iidAc, pv, h, out op);
        if (!h.Done.WaitOne(6000)) throw new Exception("activate timeout");
        int hr; object o; h.Op.GetActivateResult(out hr, out o);
        if (hr != 0) throw new Exception("activate hr=0x" + hr.ToString("x8"));
        ac = (IAudioClient)o;

        fmt = Marshal.AllocHGlobal(18);                   // WAVEFORMATEX: float32, 2 ch, 48 kHz
        Marshal.WriteInt16(fmt, 0, 3); Marshal.WriteInt16(fmt, 2, 2); Marshal.WriteInt32(fmt, 4, 48000);
        Marshal.WriteInt32(fmt, 8, 48000 * 8); Marshal.WriteInt16(fmt, 12, 8); Marshal.WriteInt16(fmt, 14, 32); Marshal.WriteInt16(fmt, 16, 0);
        int flags = 0x00020000 | 0x00040000 | unchecked((int)0x80000000) | 0x08000000;   // LOOPBACK | EVENTCALLBACK | AUTOCONVERTPCM | SRC_DEFAULT_QUALITY
        int r = ac.Initialize(0, flags, 200000, 0, fmt, IntPtr.Zero);
        if (r != 0) throw new Exception("init hr=0x" + r.ToString("x8"));
        AutoResetEvent ev = new AutoResetEvent(false);
        ac.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle());
        Guid iidCc = typeof(IAudioCaptureClient).GUID; object occ;
        r = ac.GetService(ref iidCc, out occ);
        if (r != 0) throw new Exception("service hr=0x" + r.ToString("x8"));
        IAudioCaptureClient cc = (IAudioCaptureClient)occ;
        r = ac.Start();
        if (r != 0) throw new Exception("start hr=0x" + r.ToString("x8"));
        while (!Stop) {
          ev.WaitOne(100);
          uint n; if (cc.GetNextPacketSize(out n) != 0) break;
          while (n > 0 && !Stop) {
            IntPtr data; uint frames, fl; ulong dp, qp;
            if (cc.GetBuffer(out data, out frames, out fl, out dp, out qp) != 0) break;
            float[] buf = new float[frames * 2];
            if ((fl & 2) == 0 && frames > 0) Marshal.Copy(data, buf, 0, (int)frames * 2);
            cc.ReleaseBuffer(frames);
            Push(buf);
            if (cc.GetNextPacketSize(out n) != 0) break;
          }
        }
        try { ac.Stop(); } catch (Exception) {}
      } catch (Exception e) {
        try { Console.Error.WriteLine("cap " + Pid + ": " + e.Message); } catch (Exception) {}
      } finally {
        Dead = true;
        if (par != IntPtr.Zero) Marshal.FreeHGlobal(par);
        if (pv != IntPtr.Zero) Marshal.FreeHGlobal(pv);
        if (fmt != IntPtr.Zero) Marshal.FreeHGlobal(fmt);
      }
    }
  }

  public static class Cap {
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acc, bool inh, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder sb, ref int size);
    [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
    [DllImport("kernel32.dll", EntryPoint = "Process32FirstW", CharSet = CharSet.Unicode)] static extern bool Process32First(IntPtr h, ref PE32 e);
    [DllImport("kernel32.dll", EntryPoint = "Process32NextW", CharSet = CharSet.Unicode)] static extern bool Process32Next(IntPtr h, ref PE32 e);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct PE32 {
      public uint dwSize, cntUsage, th32ProcessID; public IntPtr th32DefaultHeapID; public uint th32ModuleID, cntThreads, th32ParentProcessID; public int pcPriClassBase; public uint dwFlags;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }

    static readonly object cl = new object();
    static readonly List<CapSrc> caps = new List<CapSrc>();
    static HashSet<string> hidden = new HashSet<string>();
    static Dictionary<string, float> gains = new Dictionary<string, float>();
    static string selfKey = "";
    static volatile bool quit = false;
    static volatile bool paused = Environment.GetEnvironmentVariable("SE_CAP_PAUSED") == "1";

    static string KeyOf(uint pid) {
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h != IntPtr.Zero) {
        try {
          StringBuilder sb = new StringBuilder(1024); int n = 1024;
          if (QueryFullProcessImageName(h, 0, sb, ref n)) return sb.ToString().ToLowerInvariant();
        } catch (Exception) {} finally { CloseHandle(h); }
      }
      try { return "proc:" + Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch (Exception) { return ""; }
    }
    static Dictionary<uint, uint> Parents() {
      Dictionary<uint, uint> d = new Dictionary<uint, uint>();
      IntPtr s = CreateToolhelp32Snapshot(2, 0);
      if (s == IntPtr.Zero || s == (IntPtr)(-1)) return d;
      try {
        PE32 e = new PE32(); e.dwSize = (uint)Marshal.SizeOf(typeof(PE32));
        if (Process32First(s, ref e)) { do { d[e.th32ProcessID] = e.th32ParentProcessID; } while (Process32Next(s, ref e)); }
      } finally { CloseHandle(s); }
      return d;
    }
    static List<uint> SessionPids() {
      List<uint> list = new List<uint>();
      IMMDeviceEnumerator en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
      IMMDevice dev; if (en.GetDefaultAudioEndpoint(0, 1, out dev) != 0 || dev == null) return list;
      Guid iid = typeof(IAudioSessionManager2).GUID; object o;
      if (dev.Activate(ref iid, 23, IntPtr.Zero, out o) != 0 || o == null) return list;
      IAudioSessionManager2 mgr = (IAudioSessionManager2)o;
      IAudioSessionEnumerator se; if (mgr.GetSessionEnumerator(out se) != 0 || se == null) return list;
      int cnt; se.GetCount(out cnt);
      for (int i = 0; i < cnt; i++) {
        try {
          IAudioSessionControl2 c; if (se.GetSession(i, out c) != 0 || c == null) continue;
          if (c.IsSystemSoundsSession() == 0) continue;            // S_OK = the Windows system-sounds session (S_FALSE = a normal app)
          int st; c.GetState(out st); if (st == 2) continue;       // expired
          uint pid; c.GetProcessId(out pid); if (pid == 0) continue;
          if (!list.Contains(pid)) list.Add(pid);
        } catch (Exception) {}
      }
      return list;
    }

    static float GainOf(string key) { float g; return gains.TryGetValue(key, out g) ? g : 1f; }   // call under lock(cl)

    static void Manage() {
      while (!quit) {
        if (paused) {
          lock (cl) { for (int i = caps.Count - 1; i >= 0; i--) { caps[i].Stop = true; caps.RemoveAt(i); } }
          Thread.Sleep(120); continue;
        }
        try {
          List<uint> pids = SessionPids();
          HashSet<string> hid; string self;
          lock (cl) { hid = new HashSet<string>(hidden); self = selfKey; }
          List<uint> want = new List<uint>();
          foreach (uint p in pids) {
            string k = KeyOf(p); if (k == "") continue;
            if (hid.Contains(k) || (self != "" && k == self)) continue;
            want.Add(p);
          }
          Dictionary<uint, uint> par = Parents();       // a child whose parent is already captured is covered by the parent's tree
          List<uint> top = new List<uint>();
          foreach (uint p in want) {
            bool covered = false; uint cur = p; int guard = 0;
            while (guard++ < 24 && par.TryGetValue(cur, out cur) && cur != 0) { if (want.Contains(cur)) { covered = true; break; } }
            if (!covered) top.Add(p);
          }
          lock (cl) {
            for (int i = caps.Count - 1; i >= 0; i--) {
              CapSrc c = caps[i];
              if (c.Dead || !top.Contains(c.Pid)) { c.Stop = true; caps.RemoveAt(i); }
              else c.Gain = GainOf(c.Key);
            }
            foreach (uint p in top) {
              bool have = false; foreach (CapSrc c in caps) if (c.Pid == p) { have = true; break; }
              if (have) continue;
              CapSrc ns = new CapSrc(); ns.Pid = p; ns.Key = KeyOf(p); ns.Gain = GainOf(ns.Key);
              ns.Th = new Thread(ns.Run); ns.Th.IsBackground = true; ns.Th.Start();
              caps.Add(ns);
            }
          }
        } catch (Exception e) { try { Console.Error.WriteLine("manage: " + e.Message); } catch (Exception) {} }
        for (int i = 0; i < 6 && !quit; i++) Thread.Sleep(100);
      }
    }

    static void MixLoop() {
      Stream so = Console.OpenStandardOutput();
      Stopwatch sw = Stopwatch.StartNew(); long sent = 0;
      while (!quit) {
        Thread.Sleep(4);
        if (paused) { sent = (long)(sw.Elapsed.TotalSeconds * 48000.0); continue; }     // paused: send nothing, keep the clock in step (no burst on resume)
        long want = (long)(sw.Elapsed.TotalSeconds * 48000.0) - sent;
        if (want < 960) continue;
        int fr = (int)(Math.Min(want, 9600) / 960) * 960;
        float[] mix = new float[fr * 2];
        lock (cl) { foreach (CapSrc c in caps) c.PullInto(mix, mix.Length); }
        for (int i = 0; i < mix.Length; i++) { float v = mix[i]; if (v > 1f) mix[i] = 1f; else if (v < -1f) mix[i] = -1f; }
        byte[] bytes = new byte[mix.Length * 4];
        Buffer.BlockCopy(mix, 0, bytes, 0, bytes.Length);
        try { so.Write(bytes, 0, bytes.Length); so.Flush(); } catch (Exception) { quit = true; break; }
        sent += fr;
      }
    }

    static string B64(string s) { return Encoding.UTF8.GetString(Convert.FromBase64String(s)); }

    public static void Run() {
      Thread m = new Thread(Manage); m.IsBackground = true; m.Start();
      Thread x = new Thread(MixLoop); x.IsBackground = true; x.Start();
      string line;
      while (!quit && (line = Console.In.ReadLine()) != null) {
        try {
          string[] p = line.Split('|');
          if (p[0] == "Q") break;
          if (p[0] == "P" && p.Length > 1) { paused = p[1] == "1"; }
          if (p[0] == "S" && p.Length > 1) { lock (cl) { selfKey = p[1].Length == 0 ? "" : B64(p[1]).ToLowerInvariant(); } }
          if (p[0] == "G" && p.Length > 1) {
            Dictionary<string, float> gg = new Dictionary<string, float>();
            string js = p[1].Length == 0 ? "" : B64(p[1]);
            foreach (string part in js.Split('\n')) {
              int tab = part.LastIndexOf('\t'); if (tab <= 0) continue;
              string k = part.Substring(0, tab).Trim().ToLowerInvariant(); int pc;
              if (k.Length == 0 || !int.TryParse(part.Substring(tab + 1).Trim(), out pc)) continue;
              gg[k] = Math.Max(0, Math.Min(100, pc)) / 100f;
            }
            lock (cl) { gains = gg; foreach (CapSrc c in caps) c.Gain = GainOf(c.Key); }
          }
          if (p[0] == "X" && p.Length > 1) {
            HashSet<string> h = new HashSet<string>();
            string js = p[1].Length == 0 ? "" : B64(p[1]);
            foreach (string part in js.Split('\n')) { string t = part.Trim().ToLowerInvariant(); if (t.Length > 0) h.Add(t); }
            lock (cl) { hidden = h; }
          }
        } catch (Exception) {}
      }
      quit = true;
      lock (cl) { foreach (CapSrc c in caps) c.Stop = true; }
      Thread.Sleep(200);
    }
  }
}
"@
[SC.Cap]::Run()
