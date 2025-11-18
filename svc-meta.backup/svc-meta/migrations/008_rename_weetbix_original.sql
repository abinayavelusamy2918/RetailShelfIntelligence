-- Rename Weet-Bix Original product for better VLM detection
-- Change from "Weet-Bix Original - 97% Wholegrain" to "Weet-Bix - Breakfast Cereal"

UPDATE products
SET name = 'Weet-Bix - Breakfast Cereal'
WHERE sku_id = '12620098';
