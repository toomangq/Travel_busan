import BusanMap from "@/components/map/BusanMap";

export default function Home() {
  return (
    <main className="relative flex h-dvh flex-col">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:justify-start max-[480px]:p-2">
        <h1 className="rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-4 py-1.5 text-2xl font-extrabold tracking-tight text-[#4a3426] shadow-[3px_4px_0_#4a3426] sm:text-3xl max-[480px]:px-3 max-[480px]:py-1 max-[480px]:text-lg">
          부산 여행 지도 <span className="text-[#e85d5d]">Busan</span>
        </h1>
      </header>
      <div className="min-h-0 flex-1">
        <BusanMap />
      </div>
    </main>
  );
}
