-- A-Level combinations: which are Arts (the rest are Sciences). Sorted by their letters, as isArtsCombination does.
ALTER TABLE "School" ADD COLUMN "combinationsArts" TEXT[] DEFAULT ARRAY[]::TEXT[];

UPDATE "School" s SET "combinationsArts" = ARRAY(
  SELECT x.c FROM unnest(s."combinationsALevel") WITH ORDINALITY AS x(c, n)
  CROSS JOIN LATERAL (SELECT upper((regexp_split_to_array(btrim(x.c), '[/[:space:]]'))[1]) AS code) k
  WHERE CASE WHEN length(k.code) > 4 THEN x.c !~* 'physics|chemistry|biology|science'
    ELSE NOT (k.code ~ '[PB]' OR (k.code LIKE '%C%' AND k.code LIKE '%M%')) END
  ORDER BY x.n
) WHERE cardinality(s."combinationsALevel") > 0;
