const H = 'shipment_id,document_id,line_id,service_code,quantity,unit,unit_rate,currency,tax_basis';
const Q = ['SHP-001,QT-001,1,FRT,1,SHIPMENT,5000000,IDR,PRE_TAX', 'SHP-001,QT-001,2,HND,1,SHIPMENT,1500000,IDR,PRE_TAX', 'SHP-001,QT-001,3,TRK,1,SHIPMENT,1500000,IDR,PRE_TAX'];
export const QUOTE_CSV = [H, ...Q].join('\n');
export const INVOICE_CSV = [H, ...Q.map((r) => r.replace('QT-001', 'INV-001')), 'SHP-001,INV-001,4,SUR,1,SHIPMENT,1200000,IDR,PRE_TAX'].join('\n');
export const MAPPING = '# alias=KODE   atau   unit:alias=UNIT (hanya pemetaan yang Anda konfirmasi)\nFREIGHT=FRT\nHANDLING=HND\nTRUCKING=TRK\nSURCHARGE=SUR';
