using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

internal static class Laser
{
    [StructLayout(LayoutKind.Sequential)]
    struct IconInfo
    {
        public int icon, x, y;
        public IntPtr mask, color;
    }

    [DllImport("user32")] static extern bool GetIconInfo(IntPtr icon, out IconInfo info);
    [DllImport("user32")] static extern IntPtr CreateIconIndirect(ref IconInfo info);
    [DllImport("user32")] static extern bool DestroyIcon(IntPtr icon);
    [DllImport("user32")] static extern bool SetSystemCursor(IntPtr cursor, int id);
    [DllImport("user32")] static extern int GetSystemMetrics(int index);
    [DllImport("gdi32")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("user32")] static extern bool SystemParametersInfo(int action, int param, IntPtr value, int flags);

    // SPI_SETCURSORS reloads the user's scheme without writing to the registry.
    public static bool Restore() => SystemParametersInfo(0x57, 0, IntPtr.Zero, 0);

    public static void Apply(string style, bool dragging)
    {
        if (style == "system")
        {
            Restore();
            return;
        }

        int size = Math.Max(32, GetSystemMetrics(13));
        using var bitmap = new Bitmap(size, size);
        if (!dragging && style != "none")
        {
            using var g = Graphics.FromImage(bitmap);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TranslateTransform(size / 2f + 0.5f, size / 2f + 0.5f);
            float sc = size / 32f;
            g.ScaleTransform(sc, sc);

            if (style == "minimal")
            {
                using var fill = new SolidBrush(Color.FromArgb(242, 255, 255, 255));
                using var pen = new Pen(Color.FromArgb(185, 0, 0, 0), 1.6f);
                g.FillEllipse(fill, -5, -5, 10, 10);
                g.DrawEllipse(pen, -5, -5, 10, 10);
            }
            else if (style == "paw")
            {
                using var accent = new SolidBrush(Color.FromArgb(245, 235, 181, 58));
                g.FillEllipse(Brushes.White, -6.5f, -3.5f, 13, 10);
                g.FillEllipse(accent, -5, -2, 10, 7);
                foreach (var (tx, ty) in new[] { (-5.5f, -6f), (-2.2f, -8.5f), (2.2f, -8.5f), (5.5f, -6f) })
                {
                    g.FillEllipse(Brushes.White, tx - 2.8f, ty - 2.8f, 5.6f, 5.6f);
                    g.FillEllipse(accent, tx - 1.9f, ty - 1.9f, 3.8f, 3.8f);
                }
            }
            else // "laser"
            {
                for (int r = 12; r > 5; --r)
                {
                    using var glow = new SolidBrush(Color.FromArgb(30, 255, 12, 20));
                    g.FillEllipse(glow, -r, -r, 2 * r, 2 * r);
                }
                g.FillEllipse(Brushes.White, -5, -5, 10, 10);
                g.FillEllipse(Brushes.Red, -3.5f, -3.5f, 7, 7);
                g.FillEllipse(Brushes.White, -1, -1, 2, 2);
            }
        }

        var icon = bitmap.GetHicon();
        try
        {
            if (!GetIconInfo(icon, out var info)) throw new Exception("Cannot read cursor image");
            try
            {
                info.icon = 0;
                info.x = info.y = size / 2;
                foreach (int id in new[] { 32512, 32513, 32514, 32515, 32516, 32642, 32643, 32644, 32645, 32646, 32648, 32649, 32650, 32651 })
                {
                    var cursor = CreateIconIndirect(ref info);
                    if (cursor == IntPtr.Zero || !SetSystemCursor(cursor, id))
                        throw new Exception("Cannot set Windows cursor");
                }
            }
            finally { DeleteObject(info.mask); DeleteObject(info.color); }
        }
        finally { DestroyIcon(icon); }
    }
}
