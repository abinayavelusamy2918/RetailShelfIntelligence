-- Rename Weet-Bix Kids product for better VLM detection
-- Change from "Weet-Bix Kids - Low Sugar" to "Weet-Bix - Aussie Kids"

UPDATE products
SET name = 'Weet-Bix - Aussie Kids'
WHERE sku_id = '12620717';
