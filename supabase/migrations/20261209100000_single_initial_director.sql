-- Keep the Director role tied to the account that registered each company.
ALTER TABLE public.companies
  ADD COLUMN director_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT;

WITH first_director AS (
  SELECT DISTINCT ON (company_id) company_id, user_id
  FROM public.user_roles
  WHERE role = 'director'::public.app_role
  ORDER BY company_id, created_at, id
)
UPDATE public.companies c
SET director_user_id = first_director.user_id
FROM first_director
WHERE first_director.company_id = c.id;

WITH ranked_directors AS (
  SELECT id, row_number() OVER (PARTITION BY company_id ORDER BY created_at, id) AS position
  FROM public.user_roles
  WHERE role = 'director'::public.app_role
)
DELETE FROM public.user_roles ur
USING ranked_directors rd
WHERE ur.id = rd.id AND rd.position > 1;

CREATE UNIQUE INDEX user_roles_one_director_per_company
  ON public.user_roles (company_id)
  WHERE role = 'director'::public.app_role;

CREATE OR REPLACE FUNCTION public.protect_company_director_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.director_user_id IS NULL THEN
    RAISE EXCEPTION 'La empresa debe registrar a su Director inicial';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.director_user_id IS DISTINCT FROM NEW.director_user_id THEN
    RAISE EXCEPTION 'El Director inicial de la empresa no se puede cambiar';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_company_director_identity
  BEFORE INSERT OR UPDATE OF director_user_id ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.protect_company_director_identity();

CREATE OR REPLACE FUNCTION public.enforce_initial_company_director()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role = 'director'::public.app_role AND NOT EXISTS (
    SELECT 1
    FROM public.companies c
    WHERE c.id = NEW.company_id AND c.director_user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Solo el usuario que registró la empresa puede ser Director'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_initial_company_director
  BEFORE INSERT OR UPDATE OF user_id, company_id, role ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_initial_company_director();
