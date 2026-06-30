export const metadata = {
  title: "AI Stock Research Dashboard",
  description: "即時股票研究儀表板（研究參考用，非投資建議）",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-Hant">
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Inter:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
        <style>{`body{font-family:'Inter','Noto Sans TC',system-ui,sans-serif;}`}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
