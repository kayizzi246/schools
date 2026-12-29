-- "SANDMART SECONDARY SCHOOL" becomes "Sandmart Secondary School" (owner, 2026-12-29). New names are done by niceName()
-- in packages/shared. Here only names of two words or more that are all in capitals and hold no short name ("SS",
-- "UMEA"); those are put right when somebody saves them. The address of the page (slug) stays.
UPDATE "School"
SET name = regexp_replace(replace(replace(replace(initcap(name), ' Of ', ' of '), ' And ', ' and '), ' The ', ' the '), '([''’])S\M', '\1s', 'g')
WHERE name = upper(name) AND name ~ '[A-Z]{3,}' AND name LIKE '% %'
  AND name !~ '\m(SS|SSS|PS|CS|CU|COU|RC|SDA|UMEA|KCCA|YMCA|YWCA)\M' AND name !~ '[A-Z]\.[A-Z]';

UPDATE "Institution"
SET name = regexp_replace(replace(replace(replace(initcap(name), ' Of ', ' of '), ' And ', ' and '), ' The ', ' the '), '([''’])S\M', '\1s', 'g')
WHERE name = upper(name) AND name ~ '[A-Z]{3,}' AND name LIKE '% %'
  AND name !~ '\m(UCU|KIU|MUBS|IUIU|UTC|PTC|NTC|ICT|SDA|UMEA|YMCA)\M' AND name !~ '[A-Z]\.[A-Z]';
