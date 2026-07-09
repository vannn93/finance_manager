import os
import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

def create_logbook():
    prs = Presentation()
    
    # Set to widescreen 16:9 format
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    
    # Modern Color Palette (Aesthetic Slate Dark Theme)
    BG_COLOR = RGBColor(15, 23, 42)       # Slate 900 (Deep background)
    CARD_COLOR = RGBColor(30, 41, 59)     # Slate 800 (Card background)
    BORDER_COLOR = RGBColor(71, 85, 105)  # Slate 600 (Subtle borders)
    
    # Text Colors
    TEXT_WHITE = RGBColor(248, 250, 252)  # Slate 50 (High contrast text)
    TEXT_MUTED = RGBColor(148, 163, 184)  # Slate 400 (Secondary text)
    
    # Accent Colors
    ACCENT_CYAN = RGBColor(6, 182, 212)    # Cyan 500 (Primary accent / To Do)
    ACCENT_PURPLE = RGBColor(168, 85, 247) # Purple 500 (Secondary accent)
    ACCENT_GREEN = RGBColor(34, 197, 94)   # Green 500 (Completed / Success)
    ACCENT_AMBER = RGBColor(245, 158, 11)  # Amber 500 (In Progress)
    
    # Font Settings
    FONT_HEADER = "Segoe UI"
    FONT_BODY = "Segoe UI"
    
    # Helper: Apply background color to a slide
    def set_slide_background(slide, color):
        background = slide.background
        fill = background.fill
        fill.solid()
        fill.fore_color.rgb = color

    # Helper: Add beautifully styled textbox
    def add_custom_text(slide, left, top, width, height, text, font_name=FONT_BODY, font_size=12, font_color=TEXT_WHITE, bold=False, italic=False, align=PP_ALIGN.LEFT):
        txBox = slide.shapes.add_textbox(left, top, width, height)
        tf = txBox.text_frame
        tf.word_wrap = True
        tf.margin_top = Inches(0.02)
        tf.margin_bottom = Inches(0.02)
        tf.margin_left = Inches(0.02)
        tf.margin_right = Inches(0.02)
        
        p = tf.paragraphs[0]
        p.text = text
        p.font.name = font_name
        p.font.size = Pt(font_size)
        p.font.color.rgb = font_color
        p.font.bold = bold
        p.font.italic = italic
        p.alignment = align
        return txBox, tf

    # Helper: Add decorative accents
    def add_decorative_accent(slide, left, top, width, height, color):
        shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
        shape.fill.solid()
        shape.fill.fore_color.rgb = color
        shape.line.fill.background() # No border
        return shape

    # Helper: Add container card
    def add_card(slide, left, top, width, height, bg_color=CARD_COLOR, border_color=BORDER_COLOR, border_width=1):
        shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        shape.fill.solid()
        shape.fill.fore_color.rgb = bg_color
        if border_color:
            shape.line.color.rgb = border_color
            shape.line.width = Pt(border_width)
        else:
            shape.line.fill.background()
        return shape

    blank_slide_layout = prs.slide_layouts[6]

    # ==========================================
    # SLIDE 1: COVER SLIDE (Premium & Minimalist)
    # ==========================================
    slide_1 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_1, BG_COLOR)
    
    # 1.1 Elegant Visual Elements (Modern abstract circles on right)
    big_oval = slide_1.shapes.add_shape(MSO_SHAPE.OVAL, Inches(9.0), Inches(-1.5), Inches(6.0), Inches(6.0))
    big_oval.fill.solid()
    big_oval.fill.fore_color.rgb = RGBColor(24, 30, 48) # Slightly lighter slate for contrast
    big_oval.line.fill.background()
    
    small_oval = slide_1.shapes.add_shape(MSO_SHAPE.OVAL, Inches(10.5), Inches(0.5), Inches(3.5), Inches(3.5))
    small_oval.fill.solid()
    small_oval.fill.fore_color.rgb = RGBColor(38, 30, 62) # Subtle purple undertone
    small_oval.line.fill.background()

    # 1.2 Neon Accent Stripe (Left Border)
    add_decorative_accent(slide_1, Inches(0.8), Inches(1.5), Inches(0.08), Inches(4.5), ACCENT_CYAN)
    
    # 1.3 Main Title & Subtitle (Left-aligned)
    add_custom_text(slide_1, Inches(1.1), Inches(1.8), Inches(8.5), Inches(0.35), "PROJECT MANAGEMENT TOOL", FONT_HEADER, 13, ACCENT_CYAN, bold=True)
    add_custom_text(slide_1, Inches(1.1), Inches(2.2), Inches(8.5), Inches(1.5), "DIGITAL LOG BOOK", FONT_HEADER, 52, TEXT_WHITE, bold=True)
    add_custom_text(slide_1, Inches(1.1), Inches(3.2), Inches(8.5), Inches(0.6), "Catatan Aktivitas, Progress & Hambatan Kerja", FONT_BODY, 18, TEXT_MUTED)
    
    # 1.4 Divider line
    add_decorative_accent(slide_1, Inches(1.1), Inches(4.0), Inches(4.0), Inches(0.02), BORDER_COLOR)
    
    # 1.5 Metadata Block (Name, Role, Dept, Period)
    meta_lefts = [Inches(1.1), Inches(3.5), Inches(6.0)]
    meta_labels = [
        ("NAMA LENGKAP", "Yusffandi"),
        ("JABATAN", "Fullstack Developer"),
        ("PERIODE", "Mei - Juni 2026")
    ]
    for i, (label, val) in enumerate(meta_labels):
        x = meta_lefts[i]
        add_custom_text(slide_1, x, Inches(4.3), Inches(2.2), Inches(0.3), label, FONT_HEADER, 10, ACCENT_PURPLE, bold=True)
        add_custom_text(slide_1, x, Inches(4.6), Inches(2.2), Inches(0.4), val, FONT_BODY, 13, TEXT_WHITE, bold=True)

    # ==========================================
    # SLIDE 2: INDEX & USER GUIDE (Dashboard Index)
    # ==========================================
    slide_2 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_2, BG_COLOR)
    
    # Header
    add_custom_text(slide_2, Inches(0.8), Inches(0.5), Inches(11.7), Inches(0.5), "DAFTAR ISI & PETUNJUK", FONT_HEADER, 24, TEXT_WHITE, bold=True)
    add_custom_text(slide_2, Inches(0.8), Inches(1.0), Inches(11.7), Inches(0.4), "Panduan pengisian log book untuk efisiensi pelacakan progress", FONT_BODY, 13, TEXT_MUTED)
    
    # Agenda Cards (3 Column layout)
    card_w = Inches(3.64)
    card_h = Inches(4.5)
    gap = Inches(0.4)
    start_x = Inches(0.8)
    
    chapters = [
        ("01", "LOG BOOK HARIAN", "Catatan detail aktivitas harian dari hari Senin hingga Jumat. Fokus pada task spesifik, target pencapaian, dan deliverables harian.", ACCENT_CYAN),
        ("02", "REKAP MINGGUAN", "Ringkasan performa mingguan, highlight pencapaian utama, kendala teknis yang dihadapi, beserta solusi yang diimplementasikan.", ACCENT_PURPLE),
        ("03", "METRIKS PROGRESS", "Dashboard statistik sederhana untuk memantau persentase penyelesaian tugas, total jam kerja, serta estimasi timeline project.", ACCENT_GREEN)
    ]
    
    for i, (num, title, desc, color) in enumerate(chapters):
        cx = start_x + i * (card_w + gap)
        # Background card
        add_card(slide_2, cx, Inches(1.8), card_w, card_h)
        # Top color accent line inside card
        add_decorative_accent(slide_2, cx + Inches(0.2), Inches(2.0), Inches(0.5), Inches(0.04), color)
        
        # Number badge
        add_custom_text(slide_2, cx + Inches(0.2), Inches(2.2), Inches(1.5), Inches(0.5), num, FONT_HEADER, 28, color, bold=True)
        # Card title
        add_custom_text(slide_2, cx + Inches(0.2), Inches(2.8), card_w - Inches(0.4), Inches(0.4), title, FONT_HEADER, 16, TEXT_WHITE, bold=True)
        # Card body
        _, tf = add_custom_text(slide_2, cx + Inches(0.2), Inches(3.4), card_w - Inches(0.4), Inches(2.5), desc, FONT_BODY, 12, TEXT_MUTED)
        
        # Instructions list within the card body
        if i == 0:
            tf.add_paragraph().text = "\nCara Mengisi:\n1. Tulis tanggal & hari\n2. List task yang dikerjakan\n3. Beri tag status di akhir hari"
            tf.paragraphs[1].font.size = Pt(11)
            tf.paragraphs[1].font.color.rgb = TEXT_WHITE
        elif i == 1:
            tf.add_paragraph().text = "\nCara Mengisi:\n1. Tulis ringkasan mingguan\n2. Catat blocker / tantangan\n3. Buat rencana minggu depan"
            tf.paragraphs[1].font.size = Pt(11)
            tf.paragraphs[1].font.color.rgb = TEXT_WHITE
        elif i == 2:
            tf.add_paragraph().text = "\nCara Mengisi:\n1. Update total tugas\n2. Update tugas selesai\n3. Hitung persentase otomatis"
            tf.paragraphs[1].font.size = Pt(11)
            tf.paragraphs[1].font.color.rgb = TEXT_WHITE

    # ==========================================
    # SLIDE 3: DAILY GRID (Monday to Friday)
    # ==========================================
    slide_3 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_3, BG_COLOR)
    
    # Header
    add_custom_text(slide_3, Inches(0.8), Inches(0.5), Inches(11.7), Inches(0.5), "LOG BOOK HARIAN - MINGGU 01", FONT_HEADER, 24, TEXT_WHITE, bold=True)
    add_custom_text(slide_3, Inches(0.8), Inches(1.0), Inches(11.7), Inches(0.4), "Periode: Senin, 18 Mei 2026 - Jumat, 22 Mei 2026", FONT_BODY, 13, TEXT_MUTED)
    
    # 5 Column Grid for Mon-Fri
    col_w = Inches(2.1)
    col_gap = Inches(0.3)
    grid_start_x = Inches(0.8)
    grid_y = Inches(1.7)
    grid_h = Inches(4.8)
    
    days_data = [
        ("SENIN", "18 Mei 2026", ["- Setup environment React", "- Konfigurasi routing frontend", "- Design base components UI"], "DONE", ACCENT_GREEN),
        ("SELASA", "19 Mei 2026", ["- Slice landing page", "- Integrasi Google Fonts & HSL", "- Slicing Dashboard & Sidebar"], "DONE", ACCENT_GREEN),
        ("RABU", "20 Mei 2026", ["- Connect API Login & OTP", "- Setup local state management", "- Debugging session CORS"], "IN PROGRESS", ACCENT_AMBER),
        ("KAMIS", "21 Mei 2026", ["- Implementasikan database local", "- Offline synchronization", "- Backup logic state"], "TO DO", ACCENT_CYAN),
        ("JUMAT", "22 Mei 2026", ["- System testing offline", "- Fix minor layout bugs", "- Final feedback session"], "TO DO", ACCENT_CYAN),
    ]
    
    for i, (day, date, tasks, status, status_color) in enumerate(days_data):
        dx = grid_start_x + i * (col_w + col_gap)
        
        # Outer Card
        add_card(slide_3, dx, grid_y, col_w, grid_h, CARD_COLOR, BORDER_COLOR)
        
        # Top Color accent bar (Alternating cyan and purple)
        bar_color = ACCENT_CYAN if i % 2 == 0 else ACCENT_PURPLE
        add_decorative_accent(slide_3, dx, grid_y, col_w, Inches(0.08), bar_color)
        
        # Day name
        add_custom_text(slide_3, dx + Inches(0.15), grid_y + Inches(0.2), col_w - Inches(0.3), Inches(0.3), day, FONT_HEADER, 14, TEXT_WHITE, bold=True)
        # Date
        add_custom_text(slide_3, dx + Inches(0.15), grid_y + Inches(0.5), col_w - Inches(0.3), Inches(0.3), date, FONT_BODY, 11, TEXT_MUTED)
        
        # Divider inside card
        add_decorative_accent(slide_3, dx + Inches(0.15), grid_y + Inches(0.9), col_w - Inches(0.3), Inches(0.01), BORDER_COLOR)
        
        # Tasks bullet points
        task_text = "\n\n".join(tasks)
        add_custom_text(slide_3, dx + Inches(0.15), grid_y + Inches(1.1), col_w - Inches(0.3), Inches(2.8), task_text, FONT_BODY, 11, TEXT_MUTED)
        
        # Status Badge at the bottom
        # Pill Shape
        badge_y = grid_y + grid_h - Inches(0.55)
        badge_w = col_w - Inches(0.4)
        badge_shape = slide_3.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, dx + Inches(0.2), badge_y, badge_w, Inches(0.35))
        badge_shape.fill.solid()
        # Light opacity/color background for the status badge
        badge_shape.fill.fore_color.rgb = RGBColor(15, 23, 42)
        badge_shape.line.color.rgb = status_color
        badge_shape.line.width = Pt(1)
        
        add_custom_text(slide_3, dx + Inches(0.2), badge_y + Inches(0.03), badge_w, Inches(0.3), status, FONT_HEADER, 9, status_color, bold=True, align=PP_ALIGN.CENTER)

    # ==========================================
    # SLIDE 4: DETAILED DAILY REVIEW (Spacious layout)
    # ==========================================
    slide_4 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_4, BG_COLOR)
    
    # Header
    add_custom_text(slide_4, Inches(0.8), Inches(0.5), Inches(11.7), Inches(0.5), "DETIL REVIEW & AKTIVITAS HARIAN", FONT_HEADER, 24, TEXT_WHITE, bold=True)
    add_custom_text(slide_4, Inches(0.8), Inches(1.0), Inches(11.7), Inches(0.4), "Analisis detail implementasi teknis dan penyelesaian problem harian", FONT_BODY, 13, TEXT_MUTED)
    
    # Two Columns: Focus Deliverables vs Issue Resolution
    col_w_4 = Inches(5.6)
    col_h_4 = Inches(4.8)
    
    # Left Column: Deliverables Card
    add_card(slide_4, Inches(0.8), Inches(1.7), col_w_4, col_h_4)
    # Visual accent bar left
    add_decorative_accent(slide_4, Inches(0.8), Inches(1.7), Inches(0.06), col_h_4, ACCENT_CYAN)
    
    add_custom_text(slide_4, Inches(1.1), Inches(1.9), col_w_4 - Inches(0.5), Inches(0.4), "FOKUS UTAMA & DELIVERABLES", FONT_HEADER, 16, TEXT_WHITE, bold=True)
    add_custom_text(slide_4, Inches(1.1), Inches(2.2), col_w_4 - Inches(0.5), Inches(0.3), "Deliverables teknis yang dideploy minggu ini:", FONT_BODY, 12, TEXT_MUTED, italic=True)
    
    dev_bullets = (
        "• RESTful API integration for User Authentication\n"
        "  - Memastikan endpoint token & OTP valid dan memiliki error handling yang kuat.\n\n"
        "• UI/UX Slicing (TailwindCSS / Vanilla CSS)\n"
        "  - Mengoptimalkan dashboard layout agar mobile-responsive.\n"
        "  - Menerapkan visual glassmorphism di balance card.\n\n"
        "• State Management & Cache Controller\n"
        "  - Menyimpan data transaksi finansial secara offline aman di LocalStorage."
    )
    add_custom_text(slide_4, Inches(1.1), Inches(2.7), col_w_4 - Inches(0.5), Inches(3.5), dev_bullets, FONT_BODY, 12, TEXT_WHITE)

    # Right Column: Issue Resolution Card
    add_card(slide_4, Inches(6.9), Inches(1.7), col_w_4, col_h_4)
    # Visual accent bar left
    add_decorative_accent(slide_4, Inches(6.9), Inches(1.7), Inches(0.06), col_h_4, ACCENT_PURPLE)
    
    add_custom_text(slide_4, Inches(7.2), Inches(1.9), col_w_4 - Inches(0.5), Inches(0.4), "PROBLEM RESOLUTION & NOTES", FONT_HEADER, 16, TEXT_WHITE, bold=True)
    add_custom_text(slide_4, Inches(7.2), Inches(2.2), col_w_4 - Inches(0.5), Inches(0.3), "Tantangan teknis & solusi pemecahan masalah:", FONT_BODY, 12, TEXT_MUTED, italic=True)
    
    issue_bullets = (
        "• Blocker: CORS Issue saat integrasi API Local\n"
        "  - Deskripsi: Node.js backend menolak request dari device emulator React.\n"
        "  - Solusi: Menambahkan custom cors middleware dengan whitelist IP local laptop.\n\n"
        "• Issue: Input Validation OTP Code\n"
        "  - Deskripsi: Input OTP mendeteksi huruf, seharusnya hanya numerik.\n"
        "  - Solusi: Menggunakan regex validation pada input handler untuk membatasi input ke angka saja."
    )
    add_custom_text(slide_4, Inches(7.2), Inches(2.7), col_w_4 - Inches(0.5), Inches(3.5), issue_bullets, FONT_BODY, 12, TEXT_WHITE)

    # ==========================================
    # SLIDE 5: PROGRESS REKAP & KPI DASHBOARD
    # ==========================================
    slide_5 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_5, BG_COLOR)
    
    # Header
    add_custom_text(slide_5, Inches(0.8), Inches(0.5), Inches(11.7), Inches(0.5), "PROGRESS REKAP & METRIKS", FONT_HEADER, 24, TEXT_WHITE, bold=True)
    add_custom_text(slide_5, Inches(0.8), Inches(1.0), Inches(11.7), Inches(0.4), "Laporan statistik penyelesaian tugas (Weekly Dashboard Overview)", FONT_BODY, 13, TEXT_MUTED)
    
    # 3 Stat Cards Top
    stat_w = Inches(3.64)
    stat_h = Inches(1.3)
    stat_gap = Inches(0.4)
    stat_start_x = Inches(0.8)
    stat_y = Inches(1.7)
    
    stats_data = [
        ("TOTAL TUGAS", "18", "Tugas terdaftar di Trello", ACCENT_CYAN),
        ("SELESAI (DONE)", "14", "Telah lolos QA & deployment", ACCENT_GREEN),
        ("PERSENTASE SELESAI", "78%", "Target kuartal ini: 85%", ACCENT_PURPLE)
    ]
    
    for i, (title, num, desc, color) in enumerate(stats_data):
        sx = stat_start_x + i * (stat_w + stat_gap)
        # Background card
        add_card(slide_5, sx, stat_y, stat_w, stat_h)
        # Accent left border
        add_decorative_accent(slide_5, sx, stat_y, Inches(0.06), stat_h, color)
        
        # Number on the right
        add_custom_text(slide_5, sx + Inches(2.0), stat_y + Inches(0.2), Inches(1.4), Inches(0.9), num, FONT_HEADER, 38, color, bold=True, align=PP_ALIGN.RIGHT)
        # Label & desc on the left
        add_custom_text(slide_5, sx + Inches(0.25), stat_y + Inches(0.25), Inches(2.0), Inches(0.3), title, FONT_HEADER, 10, TEXT_WHITE, bold=True)
        add_custom_text(slide_5, sx + Inches(0.25), stat_y + Inches(0.65), Inches(2.0), Inches(0.4), desc, FONT_BODY, 10, TEXT_MUTED)

    # 2 Bottom Cards: Key Achievements & Roadmaps
    bot_w = Inches(5.6)
    bot_h = Inches(3.0)
    bot_y = Inches(3.4)
    
    # Achievements Card (Left)
    add_card(slide_5, Inches(0.8), bot_y, bot_w, bot_h)
    add_decorative_accent(slide_5, Inches(0.8), bot_y, Inches(0.06), bot_h, ACCENT_GREEN)
    
    add_custom_text(slide_5, Inches(1.1), bot_y + Inches(0.25), bot_w - Inches(0.5), Inches(0.3), "PENCAPAIAN UTAMA MINGGU INI", FONT_HEADER, 14, ACCENT_GREEN, bold=True)
    ach_text = (
        "1. Berhasil mengaktifkan demo mode offline 100% fungsional.\n"
        "2. Database local aman dengan zero-latency sync.\n"
        "3. Tampilan dashboard interaktif dengan modern glassmorphism."
    )
    add_custom_text(slide_5, Inches(1.1), bot_y + Inches(0.7), bot_w - Inches(0.5), Inches(2.0), ach_text, FONT_BODY, 11.5, TEXT_WHITE)

    # Roadmaps Card (Right)
    add_card(slide_5, Inches(6.9), bot_y, bot_w, bot_h)
    add_decorative_accent(slide_5, Inches(6.9), bot_y, Inches(0.06), bot_h, ACCENT_AMBER)
    
    add_custom_text(slide_5, Inches(7.2), bot_y + Inches(0.25), bot_w - Inches(0.5), Inches(0.3), "RENCANA TINDAK LANJUT (NEXT WEEK)", FONT_HEADER, 14, ACCENT_AMBER, bold=True)
    road_text = (
        "1. Slicing modul laporan grafik pengeluaran mingguan & bulanan.\n"
        "2. Konfigurasi push notification local untuk reminder pencatatan.\n"
        "3. Melakukan user testing internal dengan team QA."
    )
    add_custom_text(slide_5, Inches(7.2), bot_y + Inches(0.7), bot_w - Inches(0.5), Inches(2.0), road_text, FONT_BODY, 11.5, TEXT_WHITE)

    # ==========================================
    # SLIDE 6: THANK YOU SLIDE (Clean & Impactful)
    # ==========================================
    slide_6 = prs.slides.add_slide(blank_slide_layout)
    set_slide_background(slide_6, BG_COLOR)
    
    # 6.1 Abstract Shape Accents
    big_oval_6 = slide_6.shapes.add_shape(MSO_SHAPE.OVAL, Inches(-2.0), Inches(4.0), Inches(5.0), Inches(5.0))
    big_oval_6.fill.solid()
    big_oval_6.fill.fore_color.rgb = RGBColor(24, 30, 48)
    big_oval_6.line.fill.background()
    
    top_purple_oval = slide_6.shapes.add_shape(MSO_SHAPE.OVAL, Inches(8.0), Inches(-3.0), Inches(6.0), Inches(6.0))
    top_purple_oval.fill.solid()
    top_purple_oval.fill.fore_color.rgb = RGBColor(38, 30, 62)
    top_purple_oval.line.fill.background()
    
    # 6.2 Center Content
    add_custom_text(slide_6, Inches(2.0), Inches(2.2), Inches(9.3), Inches(0.4), "TERIMA KASIH", FONT_HEADER, 48, TEXT_WHITE, bold=True, align=PP_ALIGN.CENTER)
    add_custom_text(slide_6, Inches(2.0), Inches(3.2), Inches(9.3), Inches(0.4), "Semoga progress project kita selalu lancar & optimal!", FONT_BODY, 16, ACCENT_CYAN, align=PP_ALIGN.CENTER)
    
    # Divider
    add_decorative_accent(slide_6, Inches(4.66), Inches(3.8), Inches(4.0), Inches(0.02), BORDER_COLOR)
    
    # Contact Details
    contact_text = "Email: yusffandi@example.com   •   GitHub: @yusffandi   •   Telegram: @yusffandi"
    add_custom_text(slide_6, Inches(2.0), Inches(4.2), Inches(9.3), Inches(0.4), contact_text, FONT_BODY, 12, TEXT_MUTED, align=PP_ALIGN.CENTER)
    
    # Save the presentation
    filename = "Log_Book_Digital_Aesthetic.pptx"
    prs.save(filename)
    print(f"Presentation saved successfully as '{filename}'!")

if __name__ == "__main__":
    create_logbook()
