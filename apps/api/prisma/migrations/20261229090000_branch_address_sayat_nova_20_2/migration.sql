-- The head office is at Sayat-Nova 20/2 (it was seeded as 20).
-- Only touches the address still as seeded, so one an admin has edited is never overwritten.
UPDATE "branches"
SET "address" = 'Սայաթ-Նովա 20/2'
WHERE "address" = 'Սայաթ-Նովա 20';
