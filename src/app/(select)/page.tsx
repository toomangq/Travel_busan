import LanguageList from "@/components/i18n/LanguageList";

export default function SelectLanguage() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section aria-labelledby="pick" className="w-full max-w-sm rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-5 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426]">
        <p className="text-center text-2xl font-extrabold">
          Travel <span className="text-[#e85d5d]">Busan</span>
        </p>
        <h1 id="pick" className="mt-1 mb-4 text-center text-sm font-bold opacity-70">
          🌐 Choose your language
        </h1>
        <LanguageList />
      </section>
    </main>
  );
}
