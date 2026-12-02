// Column names the importer recognises in customer and order exports. Config, like the packs:
// ERP and CRM exports use many spellings, including industry terms, so they live here, not in core code.

/** Column aliases. The first name is the template header. */
export const SCHEMA = {
  customers: {
    required: ['customer_id', 'name'],
    columns: {
      customer_id: ['customerid', 'custid', 'customerno', 'customernumber', 'accountid', 'accountnumber', 'account', 'soldto', 'kunnr', 'id', 'code'],
      name: ['name', 'customername', 'accountname', 'company', 'businessname', 'tradingname'],
      segment: ['segment', 'channel', 'customertype', 'type', 'class', 'category'],
      address: ['address', 'street', 'address1', 'addressline1'],
      city: ['city', 'town'],
      lat: ['lat', 'latitude'],
      lng: ['lng', 'lon', 'long', 'longitude'],
      opens: ['opens', 'opentime', 'opening', 'openfrom'],
      closes: ['closes', 'closetime', 'closing', 'opento'],
      contact_name: ['contactname', 'contact', 'buyer', 'buyername'],
      contact_role: ['contactrole', 'role', 'title', 'jobtitle'],
      phone: ['phone', 'telephone', 'mobile', 'contactphone'],
      last_visit: ['lastvisit', 'lastvisitdate', 'lastcall', 'lastcalldate'],
      rep: ['rep', 'salesrep', 'salesperson', 'owner', 'territory', 'route', 'assignedto'],
    },
  },
  orders: {
    required: ['customer_id', 'date', 'value'],
    columns: {
      customer_id: ['customerid', 'custid', 'customerno', 'customernumber', 'accountid', 'accountnumber', 'account', 'soldto', 'kunnr'],
      order_id: ['orderid', 'ordernumber', 'orderno', 'invoice', 'invoiceno', 'invoicenumber', 'documentnumber', 'vbeln'],
      date: ['date', 'orderdate', 'invoicedate', 'documentdate', 'postingdate'],
      product: ['product', 'productname', 'item', 'itemname', 'sku', 'material', 'description', 'productcode'],
      quantity: ['quantity', 'qty', 'units', 'cases'],
      value: ['value', 'amount', 'netvalue', 'net', 'sales', 'revenue', 'linevalue', 'total', 'netamount'],
    },
  },
  products: {
    required: ['name'],
    columns: {
      product_id: ['productid', 'productcode', 'code', 'material', 'itemid', 'id', 'sku'],
      name: ['name', 'product', 'productname', 'item', 'itemname', 'description', 'title'],
      category: ['category', 'group', 'family', 'line'],
      unit: ['unit', 'uom', 'pack', 'measure'],
      price: ['price', 'listprice', 'unitprice', 'rate'],
    },
  },
};

