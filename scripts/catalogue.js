const R = [];
const add = (m, c, i, vs = ["Std"]) => vs.forEach(v => R.push({ master: m, brand: c, name: i, size: v }));
const OM = ["3.00-18", "3.50-10", "90/100-10", "90/90-12", "2.50-16", "4.50-10", "R-12", "R-14", "R-15", "R-16", "7.00-15 Small valve", "7.00-15 Long valve", "7.00-16 Small valve", "7.00-16 Long valve"];
["Owl", "MRF"].forEach(c => add("Tube", c, "Tube", OM));
add("Tube", "TVS Eurogrip", "Tube", ["3.00-18", "3.00-17", "90/100-10", "90/90-12", "90/90-17", "100/90-17", "100/90-18", "2.50-16", "4.50-10", "3.75/4.00-12 E-Rickshaw", "3.25-19 Bullet", "4.00-18 Changer", "R-12", "R-13", "R-14", "6.00-16", "7.00-15 Small valve", "7.00-16 Small valve", "7.00-16 Long valve", "7.50-16", "8.00-16 / 8.25-16", "9.00-20", "10.00-20", "12.4-28", "14.9-28", "16.9-28"]);
add("Tube", "My Pol", "Tube", ["3.00-18", "90/100-10", "2.50-16", "4.50-10", "10.00-20"]);
["Best", "Omni", "Dunlop"].forEach(c => add("Tyre", c, "Tyre"));
const T = {
  "10 inch rim": ["90/100-10 Zapper", "90/100-10 NGP", "90/100-10 Meteor", "90/90-10 NGP", "3.00-10 NGP"],
  "12 inch rim": ["90/90-12 Zapper", "90/90-12 Moto Grip", "90/90-12 Zapper N", "90/90-12 NGP", "110/70-12 Zapper N"],
  "16 inch rim": ["2.50-16 Line Button", "2.50-16 NGP", "2.50-16 Moto D"],
  "17 inch rim": ["3.00-17 Tube Type (TT)", "3.00-17 NGP", "3.00-17 Tubeless (TL)", "90/90-17", "100/90-17", "80/100-17", "140/70-17", "120/80-17"],
  "18 inch rim": ["3.00-18", "3.00-18 NGP", "3.00-18 Zapper", "3.00-18 Meteor", "3.00-18 Tubeless (TL)", "2.75-18 Zapper", "2.75-18 NGP", "2.75-18 Tubeless (TL)", "90/90-18", "120/80-18", "110/90-18", "100/90-18", "100/80-18", "80/100-18 Zapper", "80/100-18 Easy Ride", "80/100-18 Meteor", "80/100-18 NGP"],
  "19 inch rim": ["100/90-19", "90/90-19"]
};
Object.entries(T).forEach(([r, vs]) => add("Tyre", "General", "Tyre " + r, vs));
add("Patch", "General", "Pulp pearl patch", ["P1", "P2", "P3", "P4"]);
add("Patch", "Omni", "Mushroom patch", ["6W", "9W", "12W"]);
add("Patch", "Best", "Mushroom patch", ["6W", "9W", "9U", "12W", "12U"]);
add("Patch", "General", "Cushion patch");
add("Solution", "Omni", "Black solution", ["1L"]); add("Solution", "Diamond", "Black solution", ["0.5L", "1L"]); add("Solution", "Super Star", "Black solution", ["0.5L", "1L"]);
add("Solution", "Omni", "Cold solution", ["75ml"]); add("Solution", "Okay", "Cold solution", ["75ml"]); add("Solution", "Dunlop", "Cold solution", ["20ml"]); add("Solution", "Kwik", "Cold solution", ["60ml", "70ml"]);
add("Plug", "Kwik", "Plug", ["Thick", "Slim"]); add("Plug", "Best", "Plug", ["Thick", "Slim"]); add("Plug", "111", "Plug", ["Thick", "Slim"]); add("Plug", "A1", "Plug", ["Slim"]); add("Plug", "Omni", "Plug", ["Red", "Blue", "Yellow"]);
add("Plug", "SR Gemini", "Plug", ["Thick"]); add("Plug", "SR Black", "Plug", ["Thick"]);
["TR412 (bike)", "PVR70 (scooter)", "EU1532 (bike/scooter)", "TR414 (car)"].forEach(n => add("Neck", "General", n, ["Packed", "Loose"]));
add("Neck", "General", "Truck neck 1000x20", ["Nut plate", "Disco", "Volvo V3"]);
add("Neck", "General", "Jeep neck", ["Loose"]); add("Neck", "General", "JCB neck", ["Loose"]);
add("Beats", "General", "Beats", Array.from({ length: 18 }, (_, i) => String(19 + i)));
["Bolton", "Inwo", "Inwo heavy"].forEach(c => add("Tubeless Kit", c, "Tubeless repair kit"));
["Red", "Black", "Yellow"].forEach(c => add("Tubeless Kit", "Local", "Tubeless repair kit", [c]));
add("Machine", "Akari", "Impact wrench", ["996", "999"]); add("Machine", "Inwo", "Impact wrench"); add("Machine", "Techno", "Impact wrench");
add("Machine", "General", "Heat puncher machine", ["Size 1", "Size 2", "Size 3", "Size 4"]); add("Machine", "Akari", "Filling machine", ["Kobmax"]);
add("Machine", "Akari", "Air bolt gun", ["Normal", "Medium"]); add("Machine", "General", "Air bolt gun", ["Small"]);
add("Machine", "General", "Jack machine", ["2 ton", "16 ton", "70 ton", "75 ton", "100 ton", "120 ton"]);
add("Tools", "General", "Coupler", ["Japanese", "Resold", "Mini"]);
add("Tools", "Uday", "Meter", ["200psi"]); add("Tools", "Sunerra", "Meter", ["200", "300"]); add("Tools", "Inwo", "Meter", ["200", "300"]); add("Tools", "General", "Direct air pressure meter"); add("Tools", "General", "Full set meter master", ["Pipe", "Steel"]);
["Tyre bead breaker", "Tyre lever", "Roller", "Nail puller", "Neck replacement tool"].forEach(n => add("Tools", "General", n));
add("Tools", "General", "Knife", ["Small pointed", "Long pointed"]); add("Tools", "General", "Screwdriver", ["Long green", "Small red"]);
add("Filing Stone", "General", "Carbide rasp", ["Normal", "Big"]);
add("Tools", "General", "Steam pipe", ["24", "26", "28", "30", "32", "34", "36"].map(x => x + " inch"));
["Omni", "Okay", "Omex"].forEach(c => add("Parts", c, "Seat sheet"));
add("Parts", "Inwo", "Nozzle", ["Long", "Small red"]); add("Parts", "MRM", "Nozzle");
["Airking", "Inwo", "Local"].forEach(c => add("Parts", c, "Nozzle washer"));
["Air Jack", "Inwo", "Master Jack"].forEach(c => add("Parts", c, "Check kit washer 45x75x20", ["Black", "White"]));
add("Parts", "General", "Dye", ["Mini red", "Medium red", "Mini blue", "Medium blue", "L dye", "JCB small", "JCB long", "2 way", "4 way"]);
add("Parts", "Omni", "Sticker", ["Tiny round", "Mini round", "Small oval", "Small round", "Medium round"]);
["Spray washer", "Nut/plate/cone", "Valve pin", "Tyre sealant", "Chalk", "Chalk powder", "Tyre gaiter"].forEach(n => add("Parts", "General", n));
add("Parts", "General", "Reti flat", ["Small", "Medium", "Large"]);
const SKU_PREFIX = { "Tubeless Kit": "TLK" };
const n = {};
R.forEach(r => { n[r.master] = (n[r.master] || 0) + 1; const pfx = SKU_PREFIX[r.master] || r.master.replace(/\s/g, "").slice(0, 3).toUpperCase(); r.sku = pfx + String(n[r.master]).padStart(3, "0"); r.unit = "pc"; });
module.exports = R;
