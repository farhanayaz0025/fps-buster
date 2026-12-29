"""Light and dark Game Booster inspired Qt stylesheets (QSS) for VYTRON FPS BOOSTER."""

DARK_QSS = """
QMainWindow, QWidget#RootWindow {
    background-color: #06090F;
    color: #E2E8F0;
    font-family: "Segoe UI", "Plus Jakarta Sans", sans-serif;
    font-size: 13px;
}
QFrame#Sidebar {
    background-color: #0A0F18;
    border-right: 1px solid #1E293B;
}
QFrame#Card {
    background-color: #0E1522;
    border: 1px solid #1E2A3F;
    border-radius: 16px;
}
QLabel#BrandTitle {
    color: #39FF88;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.6px;
}
QLabel#SectionTitle {
    color: #F8FAFC;
    font-size: 21px;
    font-weight: 700;
}
QLabel#Muted {
    color: #94A3B8;
    font-size: 12px;
}
QLabel#MetricValue {
    color: #F8FAFC;
    font-size: 26px;
    font-weight: 700;
}
QPushButton#BoostOrb {
    background-color: #39FF88;
    color: #031209;
    border: 4px solid #164E63;
    border-radius: 82px;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 1px;
}
QPushButton#BoostOrb:hover {
    background-color: #5BFF9D;
    border-color: #22D3EE;
}
QPushButton#NavBtn {
    text-align: left;
    padding: 11px 14px;
    border: 1px solid transparent;
    border-radius: 10px;
    color: #94A3B8;
    background: transparent;
}
QPushButton#NavBtn:hover {
    background-color: #111A2B;
    color: #F8FAFC;
}
QPushButton#NavBtn[active="true"] {
    background-color: #0D2A1C;
    border: 1px solid #1F7A48;
    color: #39FF88;
    font-weight: 600;
}
QPushButton#PrimaryBtn {
    background-color: #39FF88;
    color: #04120A;
    border: none;
    border-radius: 10px;
    padding: 9px 18px;
    font-weight: 700;
}
QPushButton#SecondaryBtn {
    background-color: #0E1522;
    color: #38BDF8;
    border: 1px solid #1E3A5F;
    border-radius: 10px;
    padding: 8px 16px;
    font-weight: 600;
}
QPushButton#DangerBtn {
    background-color: #2A0D12;
    color: #FCA5A5;
    border: 1px solid #7F1D1D;
    border-radius: 10px;
    padding: 8px 16px;
    font-weight: 600;
}
QTableWidget {
    background-color: #0E1522;
    border: 1px solid #1E2A3F;
    border-radius: 12px;
    gridline-color: #172033;
    color: #E2E8F0;
}
QHeaderView::section {
    background-color: #0A0F18;
    color: #94A3B8;
    border: none;
    border-bottom: 1px solid #1E2A3F;
    padding: 8px;
    font-weight: 600;
}
QComboBox, QLineEdit, QTextEdit {
    background-color: #0A0F18;
    border: 1px solid #1E2A3F;
    border-radius: 8px;
    padding: 7px 10px;
    color: #F8FAFC;
}
QProgressBar {
    background-color: #172033;
    border-radius: 6px;
    height: 10px;
    text-align: center;
}
QProgressBar::chunk {
    background-color: #39FF88;
    border-radius: 6px;
}
"""

LIGHT_QSS = """
QMainWindow, QWidget#RootWindow {
    background-color: #F1F5F9;
    color: #0F172A;
    font-family: "Segoe UI", "Plus Jakarta Sans", sans-serif;
    font-size: 13px;
}
QFrame#Sidebar {
    background-color: #FFFFFF;
    border-right: 1px solid #E2E8F0;
}
QFrame#Card {
    background-color: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 16px;
}
QLabel#BrandTitle {
    color: #059669;
    font-size: 17px;
    font-weight: 700;
}
QLabel#SectionTitle {
    color: #0F172A;
    font-size: 21px;
    font-weight: 700;
}
QLabel#Muted {
    color: #475569;
    font-size: 12px;
}
QLabel#MetricValue {
    color: #0F172A;
    font-size: 26px;
    font-weight: 700;
}
QPushButton#BoostOrb {
    background-color: #059669;
    color: #FFFFFF;
    border: 4px solid #38BDF8;
    border-radius: 82px;
    font-size: 22px;
    font-weight: 800;
}
QPushButton#NavBtn {
    text-align: left;
    padding: 11px 14px;
    border: 1px solid transparent;
    border-radius: 10px;
    color: #475569;
    background: transparent;
}
QPushButton#NavBtn[active="true"] {
    background-color: #ECFDF5;
    border: 1px solid #6EE7B7;
    color: #047857;
    font-weight: 600;
}
QPushButton#PrimaryBtn {
    background-color: #059669;
    color: #FFFFFF;
    border: none;
    border-radius: 10px;
    padding: 9px 18px;
    font-weight: 700;
}
QPushButton#SecondaryBtn {
    background-color: #FFFFFF;
    color: #0284C7;
    border: 1px solid #BAE6FD;
    border-radius: 10px;
    padding: 8px 16px;
    font-weight: 600;
}
QPushButton#DangerBtn {
    background-color: #FEF2F2;
    color: #B91C1C;
    border: 1px solid #FECACA;
    border-radius: 10px;
    padding: 8px 16px;
    font-weight: 600;
}
QTableWidget {
    background-color: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 12px;
    color: #0F172A;
}
QComboBox, QLineEdit, QTextEdit {
    background-color: #FFFFFF;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 7px 10px;
    color: #0F172A;
}
"""
