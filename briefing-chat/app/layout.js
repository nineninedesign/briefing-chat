import "./globals.css";

export const metadata = {
  title: "Brand Briefing Chat | 99디자인 스튜디오",
  description: "브랜드 디자인 브리핑 자동화 챗",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
