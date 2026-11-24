-- Quote the loan calculator at 1 USD = 360 AMD (it shipped at 390).
-- Only touches a rate still at the old default, so a value an admin has chosen is never overwritten.
UPDATE "settings"
SET "valueJson" = jsonb_set("valueJson", '{usdToAmd}', '360'::jsonb)
WHERE "key" = 'finance.calculator'
  AND ("valueJson"->>'usdToAmd')::numeric = 390;
