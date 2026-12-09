/** Markalı sayısal kimlik: farklı varlık türlerinin kimlikleri birbirine atanamaz. */
export type Id<Brand extends string> = number & { readonly __brand: Brand };

export function asId<Brand extends string>(value: number): Id<Brand> {
  return value as Id<Brand>;
}
