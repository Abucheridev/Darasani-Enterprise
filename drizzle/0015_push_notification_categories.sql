ALTER TABLE push_preferences DROP CONSTRAINT IF EXISTS push_preferences_category_check;
ALTER TABLE push_preferences ADD CONSTRAINT push_preferences_category_check CHECK (category IN ('announcement', 'assignment', 'attendance', 'result', 'feedback'));
