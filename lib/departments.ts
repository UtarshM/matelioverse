import { APP_LIST, collapseVariants, variantsOf } from '@/lib/appCatalogue';
import type { Product } from '@/types';

/**
 * Shopping categories: ours and our own brands, each with ordered sub-category rules.
 * The first rule that matches a product's name wins; anything else goes to "Other".
 * A product that names its sub-category goes there. `cover` is the sub-category whose picture stands for the category
 * (without it: the biggest one).
 */
type Rule = [name: string, match: RegExp];

interface Department { slug: string; name: string; rules: Rule[]; cover?: string }

const DEPARTMENTS = [
  { slug: 'cement', name: 'Cement & Plaster', rules: [
    ['Gypsum Screws', /screw/i], ['Gypsum Sheets', /gypsum.*(board|sheet)|gyproc|ceiling/i], ['Punning Plaster', /plaster|punning|\bpop\b|gypsum/i], ['White Cement', /white cement/i], ['Sand (Reti)', /\bsand\b|reti/i], ['Cement', /cement|\b(opc|ppc|psc)\b/i]] },
  { slug: 'tiling', name: 'Tiling & Grouts', rules: [
    ['Tile Spacers & Cleaners', /spacer|cleaner|level/i], ['Epoxy Grout', /grout/i], ['PU Adhesive', /\bpu\b|polyurethane/i], ['Tile Adhesives', /adhesive|laticrete|roff/i]] },
  { slug: 'paints', name: 'Paints & Putty', rules: [
    ['Masking Tape', /tape/i], ['Brush & Roller', /brush|roller/i], ['Sand Paper', /sand ?\/?.*paper|abrasive|emery|grit/i], ['Waterproofing', /waterproof|damp/i], ['Putty & Primer', /putty|primer/i], ['Wood & Metal Paints', /enamel|wood|metal|varnish|polish|thinner|melamine/i], ['Exterior Paints', /exterior|\b(apex|ace|walmasta|weather)\b/i], ['Interior Paints', /interior|emulsion|distemper|tractor|royale/i]] },
  { slug: 'plywood', name: 'Plywood & MDF', rules: [
    ['HDHMR Board', /hdhmr|hdf/i], ['MDF', /\bmdf\b/i], ['Shuttering Ply & Pine', /shuttering|pine|centering/i], ['Laminates', /laminate|mica/i], ['Veneer Sheet', /veneer/i], ['Doors', /\bdoor\b/i], ['Plywood & Blockboard', /ply|block ?board/i]] },
  { slug: 'adhesives', name: 'Fevicol & Adhesives', rules: [
    ['Pest Control', /terminator|termite|preservative|pest/i], ['Instant Adhesive', /kwik|instant|cyano|super ?glue/i], ['Sealants', /sealant|silicone|foam/i], ['Wood Adhesives', /adhesive|fevicol|glue|araldite|epoxy/i]] },
  { slug: 'electrical', name: 'Electricals & Lights', rules: [
    ['MCB & RCCB', /\b(mcb|rccb|rcbo|mccb|isolator)s?\b|distribution board/i], ['Exhaust Fan', /exhaust|ventilat/i], ['Regulator', /regulator|dimmer/i], ['Extension Board', /extension|spike|combined unit|5 in 1/i], ['Alarm & Door Bell', /bell|alarm|buzzer/i], ['Holder', /holder/i], ['Junction & Fan Boxes', /(junction|fan|concealed|metal|surface|modular|gang).*box/i], ['Cable Tie, Clip & Grip', /(cable|wire).*(tie|clip|grip|gland)|rawl|wall plug/i], ['Conduit Pipe & Fittings', /conduit|casing|\bbend\b|coupler|elbow|flexible pipe/i], ['LED Lights', /led|light|bulb|batten|lamp|downlight/i], ['Sockets & Plugs', /socket|plug|\bpin top\b/i], ['Wires & Cables', /wire|cable|cat ?6/i], ['Switches & Frames', /switch|plate|frame|module/i]] },
  { slug: 'bath', name: 'Bath Fittings & Sanitaryware', rules: [
    ['Toilet Seats & Covers', /seat|toilet|commode|\bewc\b|closet|urinal/i], ['Towel Rack', /towel/i], ['Coat Hook', /hook/i], ['Connection Pipe', /connection|braided|hose/i], ['Waste Coupling', /waste|coupling|bottle trap|trap|jali/i], ['Shower', /shower/i], ['Kitchen Sink', /\bsink\b(?!.*(cock|tap|mixer))/i], ['Faucets', /faucet|cock|tap|mixer|diverter/i], ['Bathroom Accessories', /soap|shelf|tumbler|holder|mirror|brush|accessor|basin/i]] },
  { slug: 'toilets', name: 'Toilets & Basins', rules: [], cover: 'Toilets' },
  { slug: 'taps', name: 'Taps & Showers', rules: [], cover: 'Basin Taps & Mixers' },
  { slug: 'kitchen', name: 'Kitchen Sinks & Taps', rules: [], cover: 'Kitchen Sinks' },
  { slug: 'appliances', name: 'Kitchen & Home Appliances', rules: [], cover: 'Chimneys' },
  { slug: 'tiles', name: 'Floor & Wall Tiles', rules: [], cover: 'Floor Tiles 2 x 4 ft' },
  { slug: 'furniture', name: 'Furniture Fittings & Accessories', rules: [
    ['Hinges', /hinge/i], ['Tandem Box', /tandem|drawer (system|box)/i], ['Channel & Runner', /channel|runner|slide/i], ['Rolling Shutter', /shutter/i], ['Aluminium Profiles', /profile|gola/i], ['SS Wire Baskets', /basket/i], ['Storage Unit', /pantry|larder|storage|tall unit|magic corner|carousel/i], ['Hydraulic Pump', /hydraulic|gas|lift|pump/i], ['Wardrobe Tube & Accessories', /wardrobe|hanger/i], ['Kitchen Accessories', /kitchen|cutlery|bin|dish|plate/i], ['Knob & Handles', /knob|handle|pull/i], ['Nails', /\bnails?\b|\bpin\b/i], ['Furniture Accessories', /shelf|caster|castor|wheel|leg|bracket|bush|connector|screw|support|magnet|catch|stud|minifix|clip/i]] },
  { slug: 'locks', name: 'Locks & Handles', rules: [
    ['Door Closer', /closer/i], ['Pad Lock', /pad ?lock/i], ['Smart Door Locks', /smart|digital|biometric|fingerprint/i], ['Hinges & Stopper', /hinge|stopper|tower bolt|aldrop|latch/i], ['Drawer Lock', /drawer|cupboard|cabinet|multi ?purpose|push lock|cam lock/i], ['Internal Door Locks', /cylindrical|mortise|interior|bathroom|knob|lever|handle/i], ['Main Door Lock', /main door|jemmy|rim|dead ?bolt|night latch|door lock|\block\b/i]] },
  { slug: 'tools', name: 'Hardware & Tools', rules: [
    ['Measuring Tapes', /measur|freemans|spirit level/i], ['Flicker Machine', /flicker/i], ['Line Dori & Odambo', /dori|odambo|twine|plumb bob/i], ['Binding Wires & Nails', /binding|\bnails?\b/i], ['Screws', /screw(?!.*driver)|bolt|\bnut\b|anchor|fastener/i], ['Wire Mesh (Jali)', /mesh|jali|hessian|kantan|\bnet\b/i], ['Roofing Sheets', /roof|tarpaulin|tadpatri/i], ['Ghamela & Buckets', /ghamela|bucket|tub|drum/i], ['Digging Tools', /shovel|pick ?axe|kodali|pavda|powrah|spade|crow ?bar|ripping|tikam|digging/i], ['Blades & Accessories', /blade|wheel|disc|drill bit|\bbits?\b/i], ['Plastering Tools', /trowel|plaster|float|thapi|gurmala|patti/i], ['Water Pipes & Tubes', /pipe|tube|hose/i], ['Adhesive & Brown Tapes', /tape/i], ['Power Tools', /drill|grinder|cutter|saw|sander|mixer|machine|blower/i], ['Hand Tools', /hammer|plier|spanner|wrench|driver|chisel|knife|tool|gun|ladder/i]] },
  { slug: 'plumbing', name: 'Plumbing Pipes & Fittings', rules: [
    ['Solvent Cements', /solvent/i], ['Plumbing Accessories', /clamp|teflon|bracket|trap|valve|tape|jali|tank|cock/i], ['Pipes', /\bpipe\b/i], ['Fittings', /./]] },
  { slug: 'waterproofing', name: 'Waterproofing & Repair', rules: [
    ['Insecticides & Pesticides', /insecticid|pestic|termit|fenval/i], ['Crack & Block Jointing', /crack|joint|sealing tape|sealant/i], ['Repair Mortar', /repair|mortar|grout|hardener|admixture|bonding/i], ['Waterproofing', /./]] },
  { slug: 'safety', name: 'Safety & Workwear', rules: [
    ['Welding Safety', /weld|face shield/i], ['Safety Shoes & Gumboots', /shoe|gum ?boot/i], ['Umbrellas & Raincoats', /umbrella|rain ?coat|rain suit/i], ['Barricade Tapes', /barricad|caution|ribbon/i], ['Safety Belts & PP Rope', /harness|belt(?!.*jacket)|\brope\b/i], ['Safety Jackets', /jacket/i], ['Safety Masks', /mask|respirator/i], ['Ear Protectors', /\bear\b/i], ['Safety Goggles', /goggle|glasses/i], ['Safety Helmets', /helmet|strap/i], ['Safety Gloves', /glove/i]] },
  { slug: 'sand', name: 'Sand & Aggregates', rules: [['Sand (Reti)', /sand|reti/i], ['Kapchi & Grit Stone', /kapchi|grit|aggregate/i]] },
  { slug: 'own-brands', name: 'Matelio Own Brands', rules: [] },
].map((d) => ({ ...d, slug: `dept-${d.slug}` })) as Department[];

const bySlug = new Map(DEPARTMENTS.map((d) => [d.slug, d]));

export function classify(p: Pick<Product, 'name' | 'categorySlug' | 'subCategory'>): { dept: string; sub: string } {
  const d = bySlug.get(`dept-${p.categorySlug}`);
  if (!d) return { dept: 'dept-other', sub: 'Other' };
  if (p.subCategory) return { dept: d.slug, sub: p.subCategory };
  return { dept: d.slug, sub: d.rules.find(([, re]) => re.test(p.name))?.[0] || 'Other' };
}

const PRODUCTS = collapseVariants(APP_LIST);
// All sizes of a product go where its first size goes, so it is listed and counted once
const CLASSIFIED = new Map(APP_LIST.map((p) => [p.id, classify(p.variantGroup ? variantsOf(p.variantGroup)[0] : p)]));
export const departmentOf = (id: string) => CLASSIFIED.get(id);

const isDrawing = (image: string) => /^\/images\/(art|placeholders)\//.test(image);

function build() {
  const all: Omit<Department, 'rules'>[] = [...DEPARTMENTS, { slug: 'dept-other', name: 'Other' }];
  return all
    .map(({ slug, name, cover }) => {
      const items = PRODUCTS.filter((p) => CLASSIFIED.get(p.id)!.dept === slug);
      const subs = new Map<string, { name: string; count: number; image: string }>();
      for (const p of items) {
        const sub = CLASSIFIED.get(p.id)!.sub;
        const s = subs.get(sub) || { name: sub, count: 0, image: p.image };
        if (isDrawing(s.image) && !isDrawing(p.image)) s.image = p.image; // a real photo before a drawing
        s.count++;
        subs.set(sub, s);
      }
      // "Other" goes last; it stays visible so every product can be reached
      const subcategories = Array.from(subs.values()).sort((a, b) => Number(a.name === 'Other') - Number(b.name === 'Other') || b.count - a.count);
      // The picture comes from the biggest sub-category, so it shows what is mostly inside, unless `cover` names another
      const perBrand = new Map<string, number>();
      items.forEach((p) => p.brand && p.brand !== 'Generic' && perBrand.set(p.brand, (perBrand.get(p.brand) || 0) + 1));
      const brands = Array.from(perBrand).sort((a, b) => b[1] - a[1]).map(([b]) => b);
      const picture = subcategories.find((x) => x.name === cover) || subcategories.find((x) => !isDrawing(x.image)) || subcategories[0];
      return { slug, name, count: items.length, image: picture?.image || '', subcategories, brands };
    })
    .filter((d) => d.count > 0);
}
export const DEPARTMENT_LIST = build();
