-- Let an organization's owner and members clear (delete) its notifications.
-- Mirrors the existing UPDATE policy; without this, RLS silently blocks deletes.
DROP POLICY IF EXISTS "Users can delete their organization's notifications" ON public.notifications;

CREATE POLICY "Users can delete their organization's notifications"
ON public.notifications
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.organizations o WHERE o.id = org_id AND o.user_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM public.organization_members om WHERE om.org_id = notifications.org_id AND om.user_id = auth.uid()
  )
);
