-- Migration for Information Verification (Xác minh chéo)

CREATE TABLE IF NOT EXISTS public.person_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.persons(id) ON DELETE CASCADE,
  verifier_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(person_id, verifier_id)
);

CREATE INDEX IF NOT EXISTS idx_person_verifications_person_id ON public.person_verifications(person_id);

ALTER TABLE public.person_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.person_verifications;
CREATE POLICY "Enable read access for authenticated users" ON public.person_verifications FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can verify persons" ON public.person_verifications;
CREATE POLICY "Users can verify persons" ON public.person_verifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = verifier_id);

DROP POLICY IF EXISTS "Users can unverify persons" ON public.person_verifications;
CREATE POLICY "Users can unverify persons" ON public.person_verifications FOR DELETE TO authenticated USING (auth.uid() = verifier_id);
