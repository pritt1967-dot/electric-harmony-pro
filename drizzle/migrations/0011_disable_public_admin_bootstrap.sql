CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN 'ok';
  END IF;
  RETURN 'exists';
END $$;
REVOKE ALL ON FUNCTION public.claim_first_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;
COMMENT ON FUNCTION public.claim_first_admin() IS 'Compatibility check only. Never assigns roles; first-admin provisioning requires a trusted database owner.';