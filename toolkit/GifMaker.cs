// Builds help-center step GIFs in the house style:
// full 1902x1080 screenshot, red rounded highlight box with a numbered badge,
// cursor with a yellow click halo, and a dark caption bar with the step number and text.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;

public class GifFrameSpec
{
    public string Image;
    public int Num;
    public string Caption;
    public int[][] Boxes;      // each [x,y,w,h]
    public int[] Cursor;       // [x,y] tip position, optional
    public int DelayMs = 2800;
}

public static class GifMaker
{
    static readonly Color Red = Color.FromArgb(225, 29, 46);
    static readonly Color Navy = Color.FromArgb(28, 26, 74);

    public static Bitmap Annotate(GifFrameSpec f)
    {
        Bitmap src = new Bitmap(f.Image);
        Bitmap bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.DrawImage(src, 0, 0, src.Width, src.Height);
            src.Dispose();

            if (f.Boxes != null)
            {
                bool first = true;
                foreach (int[] b in f.Boxes)
                {
                    Rectangle r = new Rectangle(b[0] - 6, b[1] - 6, b[2] + 12, b[3] + 12);
                    using (GraphicsPath p = RoundRect(r, 8))
                    using (Pen pen = new Pen(Red, 4))
                        g.DrawPath(pen, p);
                    if (first && f.Num > 0) Badge(g, Math.Max(r.X, 20), Math.Max(r.Y, 20), 17, f.Num, 17f);
                    first = false;
                }
            }

            if (f.Cursor != null)
            {
                int cx = f.Cursor[0], cy = f.Cursor[1];
                using (SolidBrush halo = new SolidBrush(Color.FromArgb(150, 255, 214, 51)))
                    g.FillEllipse(halo, cx - 26, cy - 26, 52, 52);
                PointF[] arrow = {
                    new PointF(0,0), new PointF(0,26), new PointF(6.5f,20), new PointF(11,30),
                    new PointF(15.5f,28), new PointF(11,18.5f), new PointF(19,18.5f)
                };
                for (int i = 0; i < arrow.Length; i++) arrow[i] = new PointF(cx + arrow[i].X * 1.15f, cy + arrow[i].Y * 1.15f);
                g.FillPolygon(Brushes.Black, arrow);
                using (Pen w = new Pen(Color.White, 2.2f)) g.DrawPolygon(w, arrow);
            }

            if (!string.IsNullOrEmpty(f.Caption))
            {
                int barH = 96, y0 = bmp.Height - barH;
                using (SolidBrush nb = new SolidBrush(Navy)) g.FillRectangle(nb, 0, y0, bmp.Width, barH);
                using (SolidBrush rb = new SolidBrush(Red)) g.FillRectangle(rb, 0, y0, bmp.Width, 5);
                int midY = y0 + 5 + (barH - 5) / 2;
                if (f.Num > 0) Badge(g, 62, midY, 27, f.Num, 25f, true);
                using (Font font = new Font("Segoe UI", 27f, FontStyle.Regular, GraphicsUnit.Pixel))
                {
                    SizeF sz = g.MeasureString(f.Caption, font);
                    float tx = f.Num > 0 ? 110 : 40;
                    g.DrawString(f.Caption, font, Brushes.White, tx, midY - sz.Height / 2f);
                }
            }
        }
        return bmp;
    }

    static void Badge(Graphics g, float cx, float cy, float rad, int n, float fontPx, bool centerGiven = true)
    {
        using (SolidBrush rb = new SolidBrush(Red)) g.FillEllipse(rb, cx - rad, cy - rad, rad * 2, rad * 2);
        using (Font font = new Font("Segoe UI", fontPx, FontStyle.Bold, GraphicsUnit.Pixel))
        using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
            g.DrawString(n.ToString(), font, Brushes.White, new RectangleF(cx - rad, cy - rad + 1, rad * 2, rad * 2), sf);
    }

    static GraphicsPath RoundRect(Rectangle r, int rad)
    {
        GraphicsPath p = new GraphicsPath(); int d = rad * 2;
        p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure(); return p;
    }

    // ---------- GIF encoding ----------
    public static void WriteGif(string outPath, List<Bitmap> frames, List<int> delaysMs)
    {
        int w = frames[0].Width, h = frames[0].Height;
        using (FileStream fs = new FileStream(outPath, FileMode.Create))
        using (BinaryWriter bw = new BinaryWriter(fs))
        {
            bw.Write(System.Text.Encoding.ASCII.GetBytes("GIF89a"));
            bw.Write((ushort)w); bw.Write((ushort)h);
            bw.Write((byte)0x00); bw.Write((byte)0); bw.Write((byte)0);
            // loop forever
            bw.Write(new byte[] { 0x21, 0xFF, 0x0B });
            bw.Write(System.Text.Encoding.ASCII.GetBytes("NETSCAPE2.0"));
            bw.Write(new byte[] { 0x03, 0x01, 0x00, 0x00, 0x00 });
            for (int i = 0; i < frames.Count; i++)
            {
                Color[] pal; byte[] idx;
                Quantize(frames[i], out pal, out idx);
                int cs = delaysMs[i] / 10;
                bw.Write(new byte[] { 0x21, 0xF9, 0x04, 0x04, (byte)(cs & 0xFF), (byte)(cs >> 8), 0x00, 0x00 });
                bw.Write((byte)0x2C); bw.Write((ushort)0); bw.Write((ushort)0);
                bw.Write((ushort)w); bw.Write((ushort)h);
                bw.Write((byte)0x87);
                for (int c = 0; c < 256; c++)
                {
                    Color col = c < pal.Length ? pal[c] : Color.Black;
                    bw.Write(col.R); bw.Write(col.G); bw.Write(col.B);
                }
                bw.Write((byte)8);
                Lzw(bw, idx, 8);
                bw.Write((byte)0);
            }
            bw.Write((byte)0x3B);
        }
    }

    static void Quantize(Bitmap bmp, out Color[] palette, out byte[] indices)
    {
        int w = bmp.Width, h = bmp.Height;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int[] px = new int[w * h];
        Marshal.Copy(bd.Scan0, px, 0, px.Length);
        bmp.UnlockBits(bd);

        Dictionary<int, int> counts = new Dictionary<int, int>();
        for (int i = 0; i < px.Length; i++)
        {
            int c = px[i] & 0xFFFFFF; int n;
            counts.TryGetValue(c, out n); counts[c] = n + 1;
        }
        List<int> pal;
        if (counts.Count <= 256) pal = counts.Keys.ToList();
        else
        {
            // popularity on 5-6-5 buckets, keeping the most common exact colours of each bucket
            Dictionary<int, KeyValuePair<int, int>> buckets = new Dictionary<int, KeyValuePair<int, int>>();
            Dictionary<int, int> bucketTotals = new Dictionary<int, int>();
            foreach (KeyValuePair<int, int> kv in counts)
            {
                int c = kv.Key;
                int key = (((c >> 19) & 0x1F) << 11) | (((c >> 10) & 0x3F) << 5) | ((c >> 3) & 0x1F);
                int t; bucketTotals.TryGetValue(key, out t); bucketTotals[key] = t + kv.Value;
                KeyValuePair<int, int> best;
                if (!buckets.TryGetValue(key, out best) || kv.Value > best.Value) buckets[key] = kv;
            }
            pal = bucketTotals.OrderByDescending(kv => kv.Value).Take(256).Select(kv => buckets[kv.Key].Key).ToList();
        }
        palette = pal.Select(c => Color.FromArgb((c >> 16) & 0xFF, (c >> 8) & 0xFF, c & 0xFF)).ToArray();
        Dictionary<int, byte> map = new Dictionary<int, byte>();
        for (int i = 0; i < pal.Count; i++) map[pal[i]] = (byte)i;
        indices = new byte[px.Length];
        for (int i = 0; i < px.Length; i++)
        {
            int c = px[i] & 0xFFFFFF; byte b;
            if (!map.TryGetValue(c, out b))
            {
                int r = (c >> 16) & 0xFF, g = (c >> 8) & 0xFF, bl = c & 0xFF, bestD = int.MaxValue; int bi = 0;
                for (int k = 0; k < palette.Length; k++)
                {
                    int dr = r - palette[k].R, dg = g - palette[k].G, db = bl - palette[k].B;
                    int d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
                    if (d < bestD) { bestD = d; bi = k; }
                }
                b = (byte)bi; map[c] = b;
            }
            indices[i] = b;
        }
    }

    static void Lzw(BinaryWriter bw, byte[] data, int minCode)
    {
        int clear = 1 << minCode, eoi = clear + 1;
        int codeSize = minCode + 1, next = eoi + 1;
        Dictionary<int, int> dict = new Dictionary<int, int>();
        List<byte> outBytes = new List<byte>();
        int bitBuf = 0, bitCount = 0;
        Action<int> emit = code =>
        {
            bitBuf |= code << bitCount; bitCount += codeSize;
            while (bitCount >= 8) { outBytes.Add((byte)(bitBuf & 0xFF)); bitBuf >>= 8; bitCount -= 8; }
        };
        emit(clear);
        int prefix = data[0];
        for (int i = 1; i < data.Length; i++)
        {
            int k = data[i];
            int key = (prefix << 8) | k; int code;
            if (dict.TryGetValue(key, out code)) { prefix = code; continue; }
            emit(prefix);
            if (next < 4096)
            {
                dict[key] = next++;
                if (next > (1 << codeSize) && codeSize < 12) codeSize++;
            }
            else
            {
                emit(clear); dict.Clear(); codeSize = minCode + 1; next = eoi + 1;
            }
            prefix = k;
        }
        emit(prefix);
        if (next >= (1 << codeSize) && codeSize < 12) codeSize++;
        emit(eoi);
        if (bitCount > 0) outBytes.Add((byte)(bitBuf & 0xFF));
        for (int i = 0; i < outBytes.Count; i += 255)
        {
            int n = Math.Min(255, outBytes.Count - i);
            bw.Write((byte)n); bw.Write(outBytes.GetRange(i, n).ToArray());
        }
    }

    public static void Build(string outPath, GifFrameSpec[] specs, string previewDir)
    {
        List<Bitmap> frames = new List<Bitmap>(); List<int> delays = new List<int>();
        for (int i = 0; i < specs.Length; i++)
        {
            Bitmap b = Annotate(specs[i]);
            if (!string.IsNullOrEmpty(previewDir))
                b.Save(Path.Combine(previewDir, Path.GetFileNameWithoutExtension(outPath) + "-f" + (i + 1) + ".png"), ImageFormat.Png);
            frames.Add(b); delays.Add(specs[i].DelayMs);
        }
        WriteGif(outPath, frames, delays);
        foreach (Bitmap b in frames) b.Dispose();
    }
}
