using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Forms = System.Windows.Forms;
using Point = System.Drawing.Point;

internal sealed class PetConfig
{
    public static readonly string Folder = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PetCursor");
    public static readonly string SettingsPath = Path.Combine(Folder, "settings.json");

    public static readonly (string Key, string Title)[] Animals = new[]
    {
        ("dachshund", "Chó lạp xưởng (Dachshund)"),
        ("golden", "Chó Golden Retriever"),
        ("dog", "Chó nâu (Brown Dog)"),
        ("pug", "Chó Pug"),
        ("black", "Mèo đen (Black Cat)"),
        ("orange", "Mèo cam (Orange Cat)"),
        ("hamster", "Chuột Hamster"),
        ("rabbit", "Thỏ xám (Grey Rabbit)"),
    };

    public static readonly (string Key, string Title)[] PointerStyles = new[]
    {
        ("system", "Con trỏ gốc (tắt chấm đỏ)"),
        ("none", "Ẩn hết (chỉ thú cưng)"),
        ("minimal", "Chấm trắng tối giản"),
        ("paw", "Dấu chân nhỏ"),
        ("laser", "Chấm laser đỏ"),
    };

    public static readonly (string Key, string Title)[] YarnColors = new[]
    {
        ("gold", "Vàng"),
        ("red", "Đỏ"),
        ("blue", "Xanh dương"),
        ("pink", "Hồng"),
        ("purple", "Tím"),
    };

    public static readonly (string Key, string Title)[] Hats = new[]
    {
        ("none", "Không"),
        ("cap", "Mũ lưỡi trai"),
        ("bucket", "Mũ tai bèo"),
        ("beanie", "Mũ len"),
        ("santa", "Mũ Noel"),
        ("crown", "Vương miện"),
        ("wizard", "Mũ phù thủy"),
        ("beret", "Mũ nồi"),
        ("headphones", "Tai nghe"),
        ("halo", "Thiên thần"),
        ("sprout", "Mầm cây"),
    };

    public static readonly (string Key, string Title)[] Eyewear = new[]
    {
        ("none", "Không"),
        ("shades", "Kính râm"),
        ("round", "Kính tròn"),
        ("heart", "Kính tim"),
        ("blush", "Má hồng"),
    };

    public static readonly (string Key, string Title)[] Presets = new[]
    {
        ("plain", "Trơn"),
        ("royal", "Hoàng gia"),
        ("cool", "Ngầu lòi"),
        ("bucket", "Đi chơi"),
        ("streamer", "Streamer"),
        ("santa", "Noel"),
        ("wizard", "Pháp sư"),
        ("angel", "Thiên thần"),
    };

    public string coat { get; set; } = "dachshund";
    public double scale { get; set; } = 0.85;
    public double speed { get; set; } = 1.0;
    public double opacity { get; set; } = 1.0;
    public bool lowPower { get; set; } = false;
    public string pointerStyle { get; set; } = "system";
    public bool vfxClick { get; set; } = true;
    public bool vfxTrail { get; set; } = true;
    public bool vfxDust { get; set; } = true;
    public bool vfxMood { get; set; } = true;
    public bool vfxYarn { get; set; } = false;
    public string yarnColor { get; set; } = "gold";
    public bool sfxEnabled { get; set; } = true;
    public double sfxVolume { get; set; } = 0.45;
    public bool customColor { get; set; } = false;
    public string customFur { get; set; } = "#2D221E";
    public string customAccent { get; set; } = "#CB8742";
    public string customEye { get; set; } = "#EAB73C";
    public string customWord { get; set; } = "";
    // Outfit & proportions
    public string hat { get; set; } = "none";
    public string eyewear { get; set; } = "none";
    public string accessoryColor { get; set; } = "#E04F5F";
    public double chub { get; set; } = 1.0;
    public double headScale { get; set; } = 1.0;
    public double tailScale { get; set; } = 1.0;
    public double eyeScale { get; set; } = 1.0;
    public double outlineScale { get; set; } = 1.0;

    public static PetConfig Load()
    {
        try
        {
            if (File.Exists(SettingsPath))
            {
                var loaded = JsonSerializer.Deserialize<PetConfig>(File.ReadAllText(SettingsPath));
                if (loaded != null) return loaded;
            }
        }
        catch { }
        return new PetConfig();
    }

    public void Save()
    {
        Directory.CreateDirectory(Folder);
        File.WriteAllText(SettingsPath, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
    }

    public void ApplyPreset(string preset)
    {
        switch (preset)
        {
            case "royal":
                hat = "crown"; eyewear = "none"; accessoryColor = "#FFD447"; break;
            case "cool":
                hat = "cap"; eyewear = "shades"; accessoryColor = "#2E86DE"; break;
            case "bucket":
                hat = "bucket"; eyewear = "blush"; accessoryColor = "#E8B968"; break;
            case "streamer":
                hat = "headphones"; eyewear = "shades"; accessoryColor = "#8E44AD"; break;
            case "santa":
                hat = "santa"; eyewear = "blush"; accessoryColor = "#D92B3A"; break;
            case "wizard":
                hat = "wizard"; eyewear = "round"; accessoryColor = "#3E2F7E"; break;
            case "angel":
                hat = "halo"; eyewear = "blush"; accessoryColor = "#F07BAE"; break;
            default:
                hat = "none"; eyewear = "none"; break;
        }
    }

    public void RandomizeOutfit()
    {
        var rng = Random.Shared;
        string[] palette = { "#E04F5F", "#E9B53A", "#2E86DE", "#8E44AD", "#27AE60", "#F07BAE", "#FF7A1A" };
        hat = Hats[rng.Next(1, Hats.Length)].Key;
        eyewear = Eyewear[rng.Next(Eyewear.Length)].Key;
        accessoryColor = palette[rng.Next(palette.Length)];
    }

    public void Reset()
    {
        var fresh = new PetConfig();
        coat = fresh.coat; scale = fresh.scale; speed = fresh.speed; opacity = fresh.opacity; lowPower = fresh.lowPower;
        pointerStyle = fresh.pointerStyle;
        vfxClick = fresh.vfxClick; vfxTrail = fresh.vfxTrail; vfxDust = fresh.vfxDust; vfxMood = fresh.vfxMood;
        vfxYarn = fresh.vfxYarn; yarnColor = fresh.yarnColor;
        sfxEnabled = fresh.sfxEnabled; sfxVolume = fresh.sfxVolume;
        customColor = fresh.customColor; customFur = fresh.customFur; customAccent = fresh.customAccent;
        customEye = fresh.customEye; customWord = fresh.customWord;
        hat = fresh.hat; eyewear = fresh.eyewear;
        accessoryColor = fresh.accessoryColor;
        chub = fresh.chub; headScale = fresh.headScale; tailScale = fresh.tailScale;
        eyeScale = fresh.eyeScale; outlineScale = fresh.outlineScale;
    }
}

internal sealed class SoundEngine : IDisposable
{
    public static readonly string CustomDir = Path.Combine(PetConfig.Folder, "Sounds");
    private static readonly string BuiltInDir = Path.Combine(PetConfig.Folder, "BuiltInSounds");
    private readonly System.Collections.Generic.List<System.Windows.Media.MediaPlayer> active = new();
    private System.Windows.Media.MediaPlayer? loopPlayer;
    private string? loopName;

    public SoundEngine()
    {
        Directory.CreateDirectory(CustomDir);
        Directory.CreateDirectory(BuiltInDir);
        var asm = Assembly.GetExecutingAssembly();
        foreach (var res in asm.GetManifestResourceNames())
        {
            if (!res.StartsWith("Sounds.") || !res.EndsWith(".wav")) continue;
            var fileName = res.Substring("Sounds.".Length);
            var target = Path.Combine(BuiltInDir, fileName);
            using var s = asm.GetManifestResourceStream(res);
            if (s == null) continue;
            using var fs = File.Create(target);
            s.CopyTo(fs);
        }
    }

    private static bool IsDog(string coat) => coat is "dachshund" or "golden" or "dog" or "pug";
    private static bool IsSmall(string coat) => coat is "hamster" or "rabbit";

    private static string? ResolvePath(string name)
    {
        var ov = Path.Combine(CustomDir, name + ".wav");
        if (File.Exists(ov)) return ov;
        var bi = Path.Combine(BuiltInDir, name + ".wav");
        return File.Exists(bi) ? bi : null;
    }

    private static string? PickName(string ev, string coat)
    {
        var rng = Random.Shared;
        return ev switch
        {
            "voice" => IsDog(coat) ? $"bark{rng.Next(1, 4)}" : IsSmall(coat) ? $"squeak{rng.Next(1, 3)}" : $"meow{rng.Next(1, 5)}",
            "softvoice" => IsDog(coat) ? $"boof{rng.Next(1, 3)}" : IsSmall(coat) ? $"squeak{rng.Next(1, 3)}" : $"mew{rng.Next(1, 3)}",
            "pat" or "pats" or "drop" or "roll" or "fall" or "rub" => ev,
            _ => null,
        };
    }

    public void Play(string ev, string coat, double volume)
    {
        var vol = Math.Clamp(volume, 0, 1);
        if (vol <= 0.005) return;
        if (ev.StartsWith("loop:"))
        {
            var kind = ev.Substring(5);
            if (kind == "stop") StopLoop();
            else StartLoop(kind, coat, vol);
            return;
        }
        var name = PickName(ev, coat);
        var path = name != null ? ResolvePath(name) : null;
        if (path == null) return;
        var p = new System.Windows.Media.MediaPlayer();
        p.Open(new Uri(path));
        p.Volume = (ev is "pat" or "pats" or "rub") ? vol * 0.65 : vol;
        p.MediaEnded += (_, _) => { p.Close(); active.Remove(p); };
        active.Add(p);
        if (active.Count > 8) { active[0].Close(); active.RemoveAt(0); }
        p.Play();
    }

    public void StartLoop(string kind, string coat, double volume)
    {
        var name = kind == "sleep" ? (IsDog(coat) ? "dogsleep" : "sleep") : (IsDog(coat) ? "pant" : "purr");
        if (loopName == name && loopPlayer != null) { loopPlayer.Volume = Math.Clamp(volume, 0, 1) * 0.45; return; }
        StopLoop();
        var path = ResolvePath(name);
        if (path == null) return;
        var p = new System.Windows.Media.MediaPlayer();
        p.Open(new Uri(path));
        p.Volume = Math.Clamp(volume, 0, 1) * 0.45;
        p.MediaEnded += (_, _) => { p.Position = TimeSpan.Zero; p.Play(); };
        p.Play();
        loopPlayer = p;
        loopName = name;
    }

    public void UpdateVolume(double volume, bool enabled)
    {
        if (!enabled) { StopAll(); return; }
        if (loopPlayer != null) loopPlayer.Volume = Math.Clamp(volume, 0, 1) * 0.45;
    }

    public void StopLoop() { loopPlayer?.Stop(); loopPlayer?.Close(); loopPlayer = null; loopName = null; }
    public void StopAll() { StopLoop(); foreach (var p in active) { p.Stop(); p.Close(); } active.Clear(); }
    public void Dispose() => StopAll();
}

internal sealed class CatWindow : Window
{
    delegate IntPtr MouseProc(int code, IntPtr message, IntPtr data);
    [DllImport("user32")] static extern IntPtr SetWindowsHookEx(int type, MouseProc proc, IntPtr module, int thread);
    [DllImport("kernel32")] static extern IntPtr GetModuleHandle(string? name);
    [DllImport("user32")] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr message, IntPtr data);
    [DllImport("user32")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32")] static extern int SetWindowLong(IntPtr window, int index, int style);
    [DllImport("user32")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int w, int h, int flags);
    [DllImport("user32")] static extern short GetAsyncKeyState(int key);

    static string Signal(int pid) => @"Local\PetCursor.Active." + pid;
    readonly EventWaitHandle active = new(false, EventResetMode.ManualReset, Signal(Environment.ProcessId));
    readonly WebView2CompositionControl view = new() { DefaultBackgroundColor = Color.Transparent, IsHitTestVisible = false };
    readonly Forms.NotifyIcon tray = new();
    readonly Forms.ContextMenuStrip menu = new();
    readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromMilliseconds(12) };
    readonly MouseProc callback;
    readonly bool test;
    readonly PetConfig cfg = PetConfig.Load();
    readonly SoundEngine sound = new();
    SettingsForm? settingsForm;
    IntPtr handle, hook;
    Rectangle bounds;
    Point? origin, previous;
    bool paused, dragging, ready, drawn, closing;
    Process? guard;

    [STAThread]
    static int Main(string[] args)
    {
        if (args is ["--restore"]) return Laser.Restore() ? 0 : 1;
        if (args is ["--guard", var id])
        {
            int pid = int.Parse(id);
            try
            {
                using var signal = EventWaitHandle.OpenExisting(Signal(pid));
                using var parent = Process.GetProcessById(pid);
                using var started = EventWaitHandle.OpenExisting(Signal(pid) + ".Ready");
                started.Set();
                parent.WaitForExit();
                if (signal.WaitOne(0)) Laser.Restore();
                return 0;
            }
            catch { return 1; }
        }
        using var mutex = new Mutex(true, @"Local\PetCursor.Windows", out bool first);
        if (!first) return 2;
        Directory.CreateDirectory(PetConfig.Folder);
        var app = new Application();
        var window = new CatWindow(args is ["--self-test"]);
        app.DispatcherUnhandledException += (_, e) => { e.Handled = true; window.Fail(e.Exception.ToString()); };
        try { return app.Run(window); }
        finally { window.Restore(); }
    }

    CatWindow(bool test)
    {
        this.test = test;
        callback = Mouse;
        WindowStyle = WindowStyle.None;
        ResizeMode = ResizeMode.NoResize;
        AllowsTransparency = true;
        Background = System.Windows.Media.Brushes.Transparent;
        Topmost = true;
        ShowInTaskbar = ShowActivated = Focusable = false;
        Content = view;
        Width = Height = 300;
        SourceInitialized += (_, _) => {
            handle = new WindowInteropHelper(this).Handle;
            SetWindowLong(handle, -20, GetWindowLong(handle, -20) | 0x080000A0);
            Position(Forms.Cursor.Position);
        };
        Loaded += Start;
        timer.Tick += (_, _) => Move(Forms.Cursor.Position);
        Closing += (_, _) => {
            closing = true;
            timer.Stop();
            if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
            settingsForm?.Close();
            sound.Dispose();
            Restore();
            tray.Dispose();
            menu.Dispose();
            view.Dispose();
        };
    }

    void Restore()
    {
        if (active.WaitOne(0) && Laser.Restore()) active.Reset();
    }

    void Fail(string error)
    {
        if (closing) return;
        Restore();
        if (test) File.WriteAllText(Path.Combine(PetConfig.Folder, "test.log"), error);
        else MessageBox.Show(error, "PetCursor");
        Application.Current.Shutdown(1);
    }

    static string Script(string name)
    {
        using var reader = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name + ".js")!);
        return "<script>" + reader.ReadToEnd() + "</script>";
    }

    async void Start(object sender, RoutedEventArgs args)
    {
        tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        tray.Text = "PetCursor";
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += (_, _) => OpenSettings();
        tray.Visible = true;
        BuildMenu();
        var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(PetConfig.Folder, "WebView2"));
        if (closing) return;
        await view.EnsureCoreWebView2Async(env);
        if (closing) return;
        var web = view.CoreWebView2;
        web.Settings.AreDevToolsEnabled = web.Settings.AreDefaultContextMenusEnabled = false;
        web.ProcessFailed += (_, e) => Fail("WebView2 error: " + e.ProcessFailedKind);
        web.WebMessageReceived += (_, e) => Status(e.TryGetWebMessageAsString());
        web.NavigateToString("""
            <!doctype html><meta charset="utf-8">
            <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
            <style>body{margin:0;overflow:hidden}canvas{position:absolute;width:300px;height:300px;pointer-events:none;z-index:2}#vfx{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1}</style>
            <canvas id="pet"></canvas>
            <script>
            window.webkit = {messageHandlers:{status:{postMessage: m => chrome.webview.postMessage(m)}}};
            window.addEventListener('resize', () => {stopCat(); chrome.webview.postMessage('resize')});
            window.chrome.webview.addEventListener('message', e => {
                if (e.data === 'stop') stopCat();
                else if (e.data && e.data.type === 'config') setConfig(e.data.data);
                else if (Array.isArray(e.data)) input(...e.data);
            });
            </script>
            """ + Script("cat") + Script("yarn") + Script("vfx") + Script("outfit") + Script("desktop"));
    }

    void PushConfig()
    {
        cfg.Save();
        sound.UpdateVolume(cfg.sfxVolume, cfg.sfxEnabled);
        if (ready)
        {
            view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "config", data = cfg }));
        }
        if (drawn && !paused && !test) Apply();
        previous = null;
        BuildMenu();
    }

    void OpenSettings()
    {
        if (settingsForm == null || settingsForm.IsDisposed)
        {
            settingsForm = new SettingsForm(cfg, PushConfig, () => sound.Play("voice", cfg.coat, Math.Max(0.25, cfg.sfxVolume)));
            settingsForm.Show();
        }
        else
        {
            settingsForm.SyncFromConfig();
            settingsForm.Show();
            settingsForm.Activate();
        }
    }

    void Status(string message)
    {
        if (closing) return;
        if (message == "ready")
        {
            ready = true;
            PushConfig();
            if (test) { Test(); return; }
            using var started = new EventWaitHandle(false, EventResetMode.ManualReset, Signal(Environment.ProcessId) + ".Ready");
            guard = Process.Start(Environment.ProcessPath!, "--guard " + Environment.ProcessId)!;
            guard.Exited += (_, _) => Dispatcher.BeginInvoke(() => Fail("Cursor guard exited"));
            guard.EnableRaisingEvents = true;
            if (!started.WaitOne(5000)) { Fail("Cursor guard timeout"); return; }
            hook = SetWindowsHookEx(14, callback, GetModuleHandle(null), 0);
            if (hook == IntPtr.Zero) { Fail("Cannot hook mouse"); return; }
            if (!paused) { timer.Start(); Move(Forms.Cursor.Position); }
        }
        else if (message == "resize")
        {
            previous = null;
            if (ready && !test && !paused) { PushConfig(); Move(Forms.Cursor.Position); }
        }
        else if (message == "drawn")
        {
            drawn = true;
            if (!test && !paused) Apply();
        }
        else if (message.StartsWith("sfx:"))
        {
            if (cfg.sfxEnabled && !paused) sound.Play(message.Substring(4), cfg.coat, cfg.sfxVolume);
        }
        else if (message.StartsWith("fps ")) tray.Text = "PetCursor · " + message;
        else Fail(message);
    }

    void Apply()
    {
        if (cfg.pointerStyle == "system")
        {
            Restore();
            return;
        }
        if (guard == null || guard.HasExited) throw new Exception("Cursor guard not ready");
        active.Set();
        Laser.Apply(cfg.pointerStyle, dragging);
    }

    void BuildMenu()
    {
        menu.Items.Clear();
        menu.Items.Add(paused ? "Tiếp tục PetCursor" : "Tạm dừng", null, (_, _) => Toggle());
        menu.Items.Add("Cài đặt & Ngoại trang…", null, (_, _) => OpenSettings());
        var yarnItem = new Forms.ToolStripMenuItem("Thả cuộn len (Đồ chơi)") { Checked = cfg.vfxYarn };
        yarnItem.Click += (_, _) => { cfg.vfxYarn = !cfg.vfxYarn; PushConfig(); };
        menu.Items.Add(yarnItem);
        menu.Items.Add("Ngẫu nhiên ngoại trang", null, (_, _) => { cfg.RandomizeOutfit(); settingsForm?.SyncFromConfig(); PushConfig(); });
        menu.Items.Add(new Forms.ToolStripSeparator());

        var petMenu = new Forms.ToolStripMenuItem("Chọn thú cưng");
        foreach (var (key, title) in PetConfig.Animals)
        {
            var item = new Forms.ToolStripMenuItem(title) { Checked = cfg.coat == key };
            item.Click += (_, _) => { cfg.coat = key; PushConfig(); };
            petMenu.DropDownItems.Add(item);
        }
        menu.Items.Add(petMenu);

        var ptrMenu = new Forms.ToolStripMenuItem("Kiểu con trỏ");
        foreach (var (key, title) in PetConfig.PointerStyles)
        {
            var item = new Forms.ToolStripMenuItem(title) { Checked = cfg.pointerStyle == key };
            item.Click += (_, _) => { cfg.pointerStyle = key; PushConfig(); };
            ptrMenu.DropDownItems.Add(item);
        }
        menu.Items.Add(ptrMenu);

        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add("Thoát PetCursor", null, (_, _) => Close());
    }

    void Toggle()
    {
        if (test) return;
        paused = !paused;
        dragging = false;
        previous = origin = null;
        if (paused)
        {
            timer.Stop();
            Restore();
            if (ready) view.CoreWebView2.PostWebMessageAsString("stop");
            Hide();
        }
        else
        {
            Show();
            if (ready) { timer.Start(); Move(Forms.Cursor.Position); if (drawn) Apply(); }
        }
        BuildMenu();
    }

    IntPtr Mouse(int code, IntPtr msg, IntPtr data)
    {
        if (code >= 0 && !paused && !closing && (int)msg != 0x200)
        {
            var point = Marshal.PtrToStructure<Point>(data);
            int delta = Marshal.ReadInt32(data, 8) >> 16;
            int kind = (int)msg;
            Dispatcher.BeginInvoke(() => {
                if (paused || closing) return;
                switch (kind)
                {
                    case 0x201: origin = point; Send(point, "left"); break;
                    case 0x202: ReleaseBall(point); break;
                    case 0x204: Send(point, "right"); break;
                    case 0x207: Send(point, "both"); break;
                    case 0x20A: Send(point, "scroll", 0, -delta); break;
                    case 0x20E: Send(point, "scroll", delta, 0); break;
                }
            });
        }
        return CallNextHookEx(IntPtr.Zero, code, msg, data);
    }

    void ReleaseBall(Point p)
    {
        origin = null;
        if (!dragging) return;
        dragging = false;
        Apply();
        Send(p, "drop");
    }

    void Move(Point p)
    {
        if (origin is Point start)
        {
            if (GetAsyncKeyState(1) >= 0) ReleaseBall(p);
            else if (!dragging && Math.Pow(p.X - start.X, 2) + Math.Pow(p.Y - start.Y, 2) >= 9)
            {
                dragging = true;
                if (drawn) Apply();
                Send(p, "drag");
            }
        }
        if (previous != p) Send(p, "");
    }

    void Position(Point p)
    {
        var screen = Forms.Screen.FromPoint(p).Bounds;
        if (screen == bounds) return;
        bounds = screen;
        SetWindowPos(handle, new IntPtr(-1), bounds.X, bounds.Y, bounds.Width, bounds.Height, 0x10);
    }

    void Send(Point p, string action, int dx = 0, int dy = 0)
    {
        Position(p);
        previous = p;
        var dpi = System.Windows.Media.VisualTreeHelper.GetDpi(this);
        view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new object[] {
            (p.X - bounds.X) / dpi.DpiScaleX, (p.Y - bounds.Y) / dpi.DpiScaleY,
            cfg.coat, cfg.scale, action, dx, dy }));
    }

    async void Test()
    {
        var p = new Point(bounds.X + bounds.Width / 2, bounds.Y + bounds.Height / 2);
        foreach (string action in new[] { "", "left", "right", "both", "scroll", "drag", "", "drop" })
        {
            p.Offset(10, 5);
            Send(p, action, 0, 120);
            await System.Threading.Tasks.Task.Delay(180);
            if (closing) return;
        }
        File.WriteAllText(Path.Combine(PetConfig.Folder, "test.log"), "ok");
        Close();
    }
}
