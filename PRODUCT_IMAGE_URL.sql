-- Product card top image (actual logo), admin-editable from /sohaibadmin.
-- The app also works without this column (it falls back to custom_icon_url),
-- but running this once gives product images their own column.
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS image_url TEXT;
