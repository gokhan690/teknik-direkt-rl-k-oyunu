/** Oyuncunun liste gösterimi: "A. Soyad". Tek sözcüklü adda (isim paketi: `first` boş) yalnız sözcük; başında nokta ya da boşluk kalmaz. */
export function shortName(first: string, last: string): string {
  return first === '' ? last : `${first.charAt(0)}. ${last}`;
}

/** Tam ad: tek sözcüklü adda (`first` boş) başında boşluk kalmaz. */
export function joinName(first: string, last: string): string {
  return first === '' ? last : `${first} ${last}`;
}

export function ShortName({ first, last }: { first: string; last: string }) {
  if (first === '') return <>{last}</>;
  return (
    <>
      <span className="text-muted">{first.charAt(0)}.</span> {last}
    </>
  );
}
