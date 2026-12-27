using System;
using System.Drawing;
using System.Windows.Forms;

internal sealed class SettingsForm : Form
{
    private readonly PetConfig cfg;
    private readonly Action onChanged;
    private readonly Action onTestVoice;
    private bool loading;

    // Tab 1: Pet
    private readonly ComboBox animalBox = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly TrackBar scaleBar = new() { Minimum = 45, Maximum = 150, TickFrequency = 15 };
    private readonly Label scaleLbl = new() { AutoSize = true };
    private readonly TrackBar speedBar = new() { Minimum = 50, Maximum = 200, TickFrequency = 25 };
    private readonly Label speedLbl = new() { AutoSize = true };
    private readonly TrackBar opacityBar = new() { Minimum = 40, Maximum = 100, TickFrequency = 10 };
    private readonly Label opacityLbl = new() { AutoSize = true };
    private readonly TrackBar chubBar = new() { Minimum = 75, Maximum = 145, TickFrequency = 10 };
    private readonly Label chubLbl = new() { AutoSize = true };
    private readonly TrackBar headBar = new() { Minimum = 75, Maximum = 135, TickFrequency = 10 };
    private readonly Label headLbl = new() { AutoSize = true };
    private readonly TrackBar tailBar = new() { Minimum = 50, Maximum = 160, TickFrequency = 15 };
    private readonly Label tailLbl = new() { AutoSize = true };
    private readonly TrackBar eyeBar = new() { Minimum = 70, Maximum = 145, TickFrequency = 15 };
    private readonly Label eyeLbl = new() { AutoSize = true };
    private readonly TrackBar outBar = new() { Minimum = 50, Maximum = 180, TickFrequency = 20 };
    private readonly Label outLbl = new() { AutoSize = true };
    private readonly CheckBox customChk = new() { Text = "Tự chỉnh màu lông & chữ kêu", AutoSize = true };
    private readonly Button furBtn = new() { Text = "Lông chính", Width = 112 };
    private readonly Button accBtn = new() { Text = "Mảng / Tai", Width = 112 };
    private readonly Button eyeBtn = new() { Text = "Mắt", Width = 112 };
    private readonly TextBox wordBox = new() { PlaceholderText = "VD: GÂU!, MEOW!" };

    // Tab 2: Outfit
    private readonly ComboBox hatBox = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly ComboBox eyewearBox = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly Button accessoryColorBtn = new() { Text = "Chọn màu phụ kiện", Width = 160 };

    // Tab 3: VFX
    private readonly CheckBox vfxClickChk = new() { Text = "Sóng & tia sáng khi click", AutoSize = true };
    private readonly CheckBox vfxTrailChk = new() { Text = "Dấu chân khi chạy", AutoSize = true };
    private readonly CheckBox vfxDustChk = new() { Text = "Bụi chạy nhanh / cuộn trang", AutoSize = true };
    private readonly CheckBox vfxMoodChk = new() { Text = "Cảm xúc (Tim / Sao / Zzz / Chữ)", AutoSize = true };
    private readonly CheckBox vfxYarnChk = new() { Text = "Thả cuộn len lên màn hình (Đồ chơi)", AutoSize = true };
    private readonly ComboBox yarnBox = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly CheckBox sfxChk = new() { Text = "Âm thanh tổng hợp (SFX)", AutoSize = true };
    private readonly TrackBar sfxBar = new() { Minimum = 5, Maximum = 100, TickFrequency = 15 };
    private readonly Label sfxLbl = new() { AutoSize = true };

    // Tab 4: Pointer
    private readonly ComboBox pointerBox = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly CheckBox lowPowerChk = new() { Text = "Giới hạn 60 FPS (tiết kiệm CPU)", AutoSize = true };

    public SettingsForm(PetConfig cfg, Action onChanged, Action? onTestVoice = null)
    {
        this.cfg = cfg;
        this.onChanged = onChanged;
        this.onTestVoice = onTestVoice ?? (() => {});

        Text = "Cài đặt PetCursor";
        ClientSize = new Size(460, 590);
        MinimumSize = new Size(440, 500);
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 9.5f);

        foreach (var (k, t) in PetConfig.Animals) animalBox.Items.Add(new Item(k, t));
        foreach (var (k, t) in PetConfig.PointerStyles) pointerBox.Items.Add(new Item(k, t));
        foreach (var (k, t) in PetConfig.YarnColors) yarnBox.Items.Add(new Item(k, t));
        foreach (var (k, t) in PetConfig.Hats) hatBox.Items.Add(new Item(k, t));
        foreach (var (k, t) in PetConfig.Eyewear) eyewearBox.Items.Add(new Item(k, t));

        var tabs = new TabControl { Dock = DockStyle.Fill };
        Controls.Add(tabs);

        // TAB 1: THÚ CƯNG
        var pPet = MakeScrollTab();
        var gAnimal = MakeGroup("Thú cưng (8 loài)", 68);
        AddRow(gAnimal, "Chọn loài:", animalBox, 26);
        pPet.Controls.Add(gAnimal);

        var gBody = MakeGroup("Kích cỡ & Dáng người", 368);
        AddSlider(gBody, "Kích thước:", scaleBar, scaleLbl, 24);
        AddSlider(gBody, "Tốc độ:", speedBar, speedLbl, 66);
        AddSlider(gBody, "Độ mờ:", opacityBar, opacityLbl, 108);
        AddSlider(gBody, "Độ mũm mĩm:", chubBar, chubLbl, 152);
        AddSlider(gBody, "Cỡ đầu:", headBar, headLbl, 194);
        AddSlider(gBody, "Độ dài đuôi:", tailBar, tailLbl, 236);
        AddSlider(gBody, "Cỡ mắt:", eyeBar, eyeLbl, 278);
        AddSlider(gBody, "Độ dày viền:", outBar, outLbl, 320);
        pPet.Controls.Add(gBody);

        var gColor = MakeGroup("Màu lông & Chữ kêu", 128);
        customChk.Location = new Point(14, 24);
        furBtn.Location = new Point(14, 54);
        accBtn.Location = new Point(140, 54);
        eyeBtn.Location = new Point(266, 54);
        var wLbl = new Label { Text = "Chữ kêu:", Location = new Point(14, 93), AutoSize = true };
        wordBox.Location = new Point(92, 90);
        wordBox.Width = 286;
        gColor.Controls.AddRange(new Control[] { customChk, furBtn, accBtn, eyeBtn, wLbl, wordBox });
        pPet.Controls.Add(gColor);
        tabs.TabPages.Add(WrapTab("Thú cưng", pPet));

        // TAB 2: NGOẠI TRANG
        var pOutfit = MakeScrollTab();
        var gPreset = MakeGroup("Bộ phối sẵn & Ngẫu nhiên", 156);
        var px = 14; var py = 26;
        foreach (var (pk, pt) in PetConfig.Presets)
        {
            var b = new Button { Text = pt, Width = 114, Height = 28, Location = new Point(px, py) };
            b.Click += (_, _) => { cfg.ApplyPreset(pk); SyncFromConfig(); Notify(); };
            gPreset.Controls.Add(b);
            px += 124;
            if (px > 320) { px = 14; py += 34; }
        }
        var rndBtn = new Button { Text = "Ngẫu nhiên", Width = 120, Height = 28, Location = new Point(258, 128) };
        rndBtn.Click += (_, _) => { cfg.RandomizeOutfit(); SyncFromConfig(); Notify(); };
        gPreset.Height = 166;
        accessoryColorBtn.Location = new Point(14, 128);
        accessoryColorBtn.Height = 28;
        gPreset.Controls.AddRange(new Control[] { accessoryColorBtn, rndBtn });
        pOutfit.Controls.Add(gPreset);

        var gItems = MakeGroup("Mũ 3D & Kính", 116);
        AddRow(gItems, "Mũ 3D:", hatBox, 26);
        AddRow(gItems, "Kính & Mặt:", eyewearBox, 66);
        pOutfit.Controls.Add(gItems);
        tabs.TabPages.Add(WrapTab("Ngoại trang", pOutfit));

        // TAB 3: HIỆU ỨNG
        var pVfx = MakeScrollTab();
        var gVfx = MakeGroup("Hiệu ứng VFX & Cuộn len", 214);
        vfxClickChk.Location = new Point(14, 24);
        vfxTrailChk.Location = new Point(14, 52);
        vfxDustChk.Location = new Point(14, 80);
        vfxMoodChk.Location = new Point(14, 108);
        vfxYarnChk.Location = new Point(14, 140);
        gVfx.Controls.AddRange(new Control[] { vfxClickChk, vfxTrailChk, vfxDustChk, vfxMoodChk, vfxYarnChk });
        AddRow(gVfx, "Màu cuộn len:", yarnBox, 172);
        pVfx.Controls.Add(gVfx);

        var gSfx = MakeGroup("Âm thanh (Native WAV + Thư mục riêng)", 148);
        sfxChk.Location = new Point(14, 26);
        gSfx.Controls.Add(sfxChk);
        AddSlider(gSfx, "Âm lượng:", sfxBar, sfxLbl, 58);
        var testBtn = new Button { Text = "Nghe thử tiếng kêu", Location = new Point(14, 102), Width = 160, Height = 28 };
        testBtn.Click += (_, _) => onTestVoice();
        var openBtn = new Button { Text = "Mở thư mục âm thanh…", Location = new Point(196, 102), Width = 182, Height = 28 };
        openBtn.Click += (_, _) => System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("explorer.exe", SoundEngine.CustomDir) { UseShellExecute = true });
        gSfx.Controls.AddRange(new Control[] { testBtn, openBtn });
        pVfx.Controls.Add(gSfx);
        tabs.TabPages.Add(WrapTab("Hiệu ứng", pVfx));

        // TAB 4: CON TRỎ
        var pPtr = MakeScrollTab();
        var gPtr = MakeGroup("Kiểu con trỏ chuột", 92);
        AddRow(gPtr, "Hiển thị:", pointerBox, 28);
        var ptrNote = new Label
        {
            Text = "Mặc định giữ con trỏ gốc của Windows và tắt chấm đỏ.",
            Location = new Point(14, 62),
            AutoSize = true,
            ForeColor = Color.DimGray,
        };
        gPtr.Controls.Add(ptrNote);
        pPtr.Controls.Add(gPtr);

        var gPerf = MakeGroup("Hiệu năng & Khôi phục", 92);
        lowPowerChk.Location = new Point(14, 26);
        var resetBtn = new Button { Text = "Đặt lại mặc định", Location = new Point(242, 52), Width = 136 };
        resetBtn.Click += (_, _) => { cfg.Reset(); SyncFromConfig(); Notify(); };
        gPerf.Controls.AddRange(new Control[] { lowPowerChk, resetBtn });
        pPtr.Controls.Add(gPerf);
        tabs.TabPages.Add(WrapTab("Con trỏ", pPtr));

        BindEvents();
        SyncFromConfig();
    }

    private static FlowLayoutPanel MakeScrollTab() => new()
    {
        Dock = DockStyle.Fill,
        AutoScroll = true,
        FlowDirection = FlowDirection.TopDown,
        WrapContents = false,
        Padding = new Padding(12),
    };

    private static TabPage WrapTab(string title, Control content)
    {
        var page = new TabPage(title);
        page.Controls.Add(content);
        return page;
    }

    private static GroupBox MakeGroup(string title, int height) => new()
    {
        Text = title,
        Width = 398,
        Height = height,
        Margin = new Padding(0, 0, 0, 10),
    };

    private static void AddRow(GroupBox g, string label, Control c, int y)
    {
        var l = new Label { Text = label, Location = new Point(14, y + 4), Width = 128 };
        c.Location = new Point(146, y);
        c.Width = 236;
        g.Controls.AddRange(new Control[] { l, c });
    }

    private static void AddSlider(GroupBox g, string label, TrackBar bar, Label val, int y)
    {
        var l = new Label { Text = label, Location = new Point(14, y + 4), Width = 104 };
        bar.Location = new Point(118, y);
        bar.Width = 204;
        bar.Height = 28;
        val.Location = new Point(328, y + 4);
        g.Controls.AddRange(new Control[] { l, bar, val });
    }

    private void PickColor(Button btn, string current, Action<string> apply)
    {
        using var dlg = new ColorDialog { Color = ColorTranslator.FromHtml(current), FullOpen = true };
        if (dlg.ShowDialog(this) != DialogResult.OK) return;
        string hex = $"#{dlg.Color.R:X2}{dlg.Color.G:X2}{dlg.Color.B:X2}";
        btn.BackColor = dlg.Color;
        apply(hex);
        Notify();
    }

    private void BindEvents()
    {
        animalBox.SelectedIndexChanged += (_, _) => { if (!loading && animalBox.SelectedItem is Item i) { cfg.coat = i.Key; Notify(); } };
        pointerBox.SelectedIndexChanged += (_, _) => { if (!loading && pointerBox.SelectedItem is Item i) { cfg.pointerStyle = i.Key; Notify(); } };
        yarnBox.SelectedIndexChanged += (_, _) => { if (!loading && yarnBox.SelectedItem is Item i) { cfg.yarnColor = i.Key; Notify(); } };
        hatBox.SelectedIndexChanged += (_, _) => { if (!loading && hatBox.SelectedItem is Item i) { cfg.hat = i.Key; Notify(); } };
        eyewearBox.SelectedIndexChanged += (_, _) => { if (!loading && eyewearBox.SelectedItem is Item i) { cfg.eyewear = i.Key; Notify(); } };

        scaleBar.ValueChanged += (_, _) => { if (loading) return; cfg.scale = scaleBar.Value / 100.0; scaleLbl.Text = $"{scaleBar.Value}%"; Notify(); };
        speedBar.ValueChanged += (_, _) => { if (loading) return; cfg.speed = speedBar.Value / 100.0; speedLbl.Text = $"{cfg.speed:0.00}x"; Notify(); };
        opacityBar.ValueChanged += (_, _) => { if (loading) return; cfg.opacity = opacityBar.Value / 100.0; opacityLbl.Text = $"{opacityBar.Value}%"; Notify(); };
        chubBar.ValueChanged += (_, _) => { if (loading) return; cfg.chub = chubBar.Value / 100.0; chubLbl.Text = $"{cfg.chub:0.00}x"; Notify(); };
        headBar.ValueChanged += (_, _) => { if (loading) return; cfg.headScale = headBar.Value / 100.0; headLbl.Text = $"{cfg.headScale:0.00}x"; Notify(); };
        tailBar.ValueChanged += (_, _) => { if (loading) return; cfg.tailScale = tailBar.Value / 100.0; tailLbl.Text = $"{cfg.tailScale:0.00}x"; Notify(); };
        eyeBar.ValueChanged += (_, _) => { if (loading) return; cfg.eyeScale = eyeBar.Value / 100.0; eyeLbl.Text = $"{cfg.eyeScale:0.00}x"; Notify(); };
        outBar.ValueChanged += (_, _) => { if (loading) return; cfg.outlineScale = outBar.Value / 100.0; outLbl.Text = $"{cfg.outlineScale:0.00}x"; Notify(); };

        customChk.CheckedChanged += (_, _) => { if (loading) return; cfg.customColor = customChk.Checked; UpdateCustomEnabled(); Notify(); };
        furBtn.Click += (_, _) => PickColor(furBtn, cfg.customFur, h => cfg.customFur = h);
        accBtn.Click += (_, _) => PickColor(accBtn, cfg.customAccent, h => cfg.customAccent = h);
        eyeBtn.Click += (_, _) => PickColor(eyeBtn, cfg.customEye, h => cfg.customEye = h);
        accessoryColorBtn.Click += (_, _) => PickColor(accessoryColorBtn, cfg.accessoryColor, h => cfg.accessoryColor = h);
        wordBox.TextChanged += (_, _) => { if (!loading) { cfg.customWord = wordBox.Text; Notify(); } };

        vfxClickChk.CheckedChanged += (_, _) => { if (!loading) { cfg.vfxClick = vfxClickChk.Checked; Notify(); } };
        vfxTrailChk.CheckedChanged += (_, _) => { if (!loading) { cfg.vfxTrail = vfxTrailChk.Checked; Notify(); } };
        vfxDustChk.CheckedChanged += (_, _) => { if (!loading) { cfg.vfxDust = vfxDustChk.Checked; Notify(); } };
        vfxMoodChk.CheckedChanged += (_, _) => { if (!loading) { cfg.vfxMood = vfxMoodChk.Checked; Notify(); } };
        vfxYarnChk.CheckedChanged += (_, _) => { if (!loading) { cfg.vfxYarn = vfxYarnChk.Checked; yarnBox.Enabled = cfg.vfxYarn; Notify(); } };
        sfxChk.CheckedChanged += (_, _) => { if (!loading) { cfg.sfxEnabled = sfxChk.Checked; sfxBar.Enabled = cfg.sfxEnabled; Notify(); } };
        sfxBar.ValueChanged += (_, _) => { if (loading) return; cfg.sfxVolume = sfxBar.Value / 100.0; sfxLbl.Text = $"{sfxBar.Value}%"; Notify(); };
        lowPowerChk.CheckedChanged += (_, _) => { if (!loading) { cfg.lowPower = lowPowerChk.Checked; Notify(); } };
    }

    private void UpdateCustomEnabled() => furBtn.Enabled = accBtn.Enabled = eyeBtn.Enabled = wordBox.Enabled = cfg.customColor;

    private void Notify() { cfg.Save(); onChanged(); }

    public void SyncFromConfig()
    {
        loading = true;
        SelectByKey(animalBox, cfg.coat);
        SelectByKey(pointerBox, cfg.pointerStyle);
        SelectByKey(yarnBox, cfg.yarnColor);
        SelectByKey(hatBox, cfg.hat);
        SelectByKey(eyewearBox, cfg.eyewear);
        accessoryColorBtn.BackColor = ColorTranslator.FromHtml(cfg.accessoryColor);

        scaleBar.Value = Math.Clamp((int)Math.Round(cfg.scale * 100), scaleBar.Minimum, scaleBar.Maximum);
        scaleLbl.Text = $"{scaleBar.Value}%";
        speedBar.Value = Math.Clamp((int)Math.Round(cfg.speed * 100), speedBar.Minimum, speedBar.Maximum);
        speedLbl.Text = $"{speedBar.Value / 100.0:0.00}x";
        opacityBar.Value = Math.Clamp((int)Math.Round(cfg.opacity * 100), opacityBar.Minimum, opacityBar.Maximum);
        opacityLbl.Text = $"{opacityBar.Value}%";
        chubBar.Value = Math.Clamp((int)Math.Round(cfg.chub * 100), chubBar.Minimum, chubBar.Maximum);
        chubLbl.Text = $"{chubBar.Value / 100.0:0.00}x";
        headBar.Value = Math.Clamp((int)Math.Round(cfg.headScale * 100), headBar.Minimum, headBar.Maximum);
        headLbl.Text = $"{headBar.Value / 100.0:0.00}x";
        tailBar.Value = Math.Clamp((int)Math.Round(cfg.tailScale * 100), tailBar.Minimum, tailBar.Maximum);
        tailLbl.Text = $"{tailBar.Value / 100.0:0.00}x";
        eyeBar.Value = Math.Clamp((int)Math.Round(cfg.eyeScale * 100), eyeBar.Minimum, eyeBar.Maximum);
        eyeLbl.Text = $"{eyeBar.Value / 100.0:0.00}x";
        outBar.Value = Math.Clamp((int)Math.Round(cfg.outlineScale * 100), outBar.Minimum, outBar.Maximum);
        outLbl.Text = $"{outBar.Value / 100.0:0.00}x";

        customChk.Checked = cfg.customColor;
        furBtn.BackColor = ColorTranslator.FromHtml(cfg.customFur);
        accBtn.BackColor = ColorTranslator.FromHtml(cfg.customAccent);
        eyeBtn.BackColor = ColorTranslator.FromHtml(cfg.customEye);
        wordBox.Text = cfg.customWord;
        UpdateCustomEnabled();

        vfxClickChk.Checked = cfg.vfxClick;
        vfxTrailChk.Checked = cfg.vfxTrail;
        vfxDustChk.Checked = cfg.vfxDust;
        vfxMoodChk.Checked = cfg.vfxMood;
        vfxYarnChk.Checked = cfg.vfxYarn;
        yarnBox.Enabled = cfg.vfxYarn;
        sfxChk.Checked = cfg.sfxEnabled;
        sfxBar.Value = Math.Clamp((int)Math.Round(cfg.sfxVolume * 100), sfxBar.Minimum, sfxBar.Maximum);
        sfxBar.Enabled = cfg.sfxEnabled;
        sfxLbl.Text = $"{sfxBar.Value}%";
        lowPowerChk.Checked = cfg.lowPower;
        loading = false;
    }

    private static void SelectByKey(ComboBox box, string key)
    {
        for (int i = 0; i < box.Items.Count; i++)
        {
            if (box.Items[i] is Item item && item.Key == key) { box.SelectedIndex = i; return; }
        }
        if (box.Items.Count > 0) box.SelectedIndex = 0;
    }

    private sealed record Item(string Key, string Title)
    {
        public override string ToString() => Title;
    }
}
