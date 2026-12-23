// Common groceries in both app languages, for the suggestions while adding to the grocery list (`grocerySuggestions` in
// `groceries.ts`), so they help from the first day, before there is a history of things bought. Names as they would be
// written on a list: plural where one buys several.

/** One thing to buy, in English and German; null where it isn't said in that language (most brands, a few things). */
export type DictionaryEntry = { en: string | null; de: string | null };

type Pair = [en: string | null, de: string | null];

// Not food, and brands: on the grocery list, but nothing to cook with (`foodIn`)
const household: Pair[] = [
  // Household
  ['Aluminium foil', 'Alufolie'], ['Baking paper', 'Backpapier'], ['Bin bags', 'Müllbeutel'], ['Cling film', 'Frischhaltefolie'], ['Dishwasher tablets', 'Spülmaschinentabs'],
  ['Kitchen roll', 'Küchenrolle'], ['Laundry detergent', 'Waschmittel'], ['Napkins', 'Servietten'], ['Shampoo', 'Shampoo'], ['Soap', 'Seife'],
  ['Sponges', 'Schwämme'], ['Tissues', 'Taschentücher'], ['Toilet paper', 'Toilettenpapier'], ['Toothpaste', 'Zahnpasta'], ['Washing-up liquid', 'Spülmittel'],
];
const householdMore: Pair[] = [
  // Household
  ['Air freshener', 'Lufterfrischer'], ['Disinfectant', 'Desinfektionsmittel'], ['Disinfecting wipes', 'Desinfektionstücher'], ['Cream cleaner', 'Scheuermilch'], ['Oven cleaner', 'Backofenreiniger'],
  ['Drain cleaner', 'Abflussreiniger'], ['Furniture polish', 'Möbelpolitur'], ['Toilet blocks', 'WC-Steine'], ['Delicates detergent', 'Feinwaschmittel'], ['Colour detergent', 'Colorwaschmittel'],
  ['Broom', 'Besen'], ['Mop', 'Wischmopp'], ['Wax paper', 'Butterbrotpapier'], ['Storage containers', 'Frischhaltedosen'], ['Plastic cutlery', 'Plastikbesteck'],
  ['Paper cups', 'Pappbecher'],
  // Personal care and health
  ['Hair gel', 'Haargel'], ['Hairspray', 'Haarspray'], ['Hair dye', 'Haarfarbe'], ['Face cream', 'Gesichtscreme'], ['Razor blades', 'Rasierklingen'],
  ['Nail polish remover', 'Nagellackentferner'], ['Panty liners', 'Slipeinlagen'], ['Incontinence pads', 'Inkontinenzeinlagen'], ['Nappy cream', 'Wundschutzcreme'], ['Cough syrup', 'Hustensaft'],
  ['Cold medicine', 'Erkältungsmittel'], ['Allergy tablets', 'Allergietabletten'], ['Indigestion tablets', 'Mittel gegen Sodbrennen'], ['Condoms', 'Kondome'],
  // Pets
  ['Dog treats', 'Hundeleckerli'], ['Bird seed', 'Vogelfutter'],
];
const householdRest: Pair[] = [
  // More household
  ['Freezer bags', 'Gefrierbeutel'], ['Sandwich bags', 'Brotbeutel'], ['Muffin cases', 'Muffinförmchen'], ['Candles', 'Kerzen'], ['Birthday candles', 'Geburtstagskerzen'],
  ['Matches', 'Streichhölzer'], ['Lighter', 'Feuerzeug'], ['Batteries', 'Batterien'], ['Light bulbs', 'Glühbirnen'], ['Charcoal', 'Grillkohle'],
  ['Firelighters', 'Grillanzünder'], ['Skewers', 'Schaschlikspieße'], ['Toothpicks', 'Zahnstocher'], ['Straws', 'Strohhalme'], ['Paper plates', 'Pappteller'],
  ['Plastic cups', 'Becher'], ['Dishcloths', 'Spültücher'], ['Scourers', 'Topfschwämme'], ['Rubber gloves', 'Gummihandschuhe'], ['All-purpose cleaner', 'Allzweckreiniger'],
  ['Bathroom cleaner', 'Badreiniger'], ['Glass cleaner', 'Glasreiniger'], ['Toilet cleaner', 'Toilettenreiniger'], ['Descaler', 'Entkalker'], ['Bleach', 'Bleiche'],
  ['Fabric softener', 'Weichspüler'], ['Stain remover', 'Fleckenentferner'], ['Dishwasher salt', 'Spülmaschinensalz'], ['Rinse aid', 'Klarspüler'], ['Hand soap', 'Handseife'],
  ['Shower gel', 'Duschgel'], ['Conditioner', 'Spülung'], ['Deodorant', 'Deo'], ['Toothbrushes', 'Zahnbürsten'], ['Dental floss', 'Zahnseide'],
  ['Mouthwash', 'Mundspülung'], ['Razors', 'Rasierer'], ['Shaving foam', 'Rasierschaum'], ['Sun cream', 'Sonnencreme'], ['Body lotion', 'Bodylotion'],
  ['Hand cream', 'Handcreme'], ['Lip balm', 'Lippenpflege'], ['Cotton pads', 'Wattepads'], ['Cotton buds', 'Wattestäbchen'], ['Plasters', 'Pflaster'],
  ['Painkillers', 'Schmerztabletten'], ['Tampons', 'Tampons'], ['Sanitary pads', 'Binden'], ['Nappies', 'Windeln'], ['Baby wipes', 'Feuchttücher'],
  ['Cat food', 'Katzenfutter'], ['Dog food', 'Hundefutter'], ['Cat litter', 'Katzenstreu'], ['Flowers', 'Blumen'],
  // The odd things for the house one picks up while there
  ['Glue', 'Kleber'], ['Super glue', 'Sekundenkleber'], ['Sticky tape', 'Klebeband'], ['Duct tape', 'Gewebeband'], ['Kitchen string', 'Küchengarn'],
  ['Rubber bands', 'Gummiringe'], ['Cable ties', 'Kabelbinder'], ['Hair ties', 'Haargummis'], ['Tea lights', 'Teelichter'], ['Wrapping paper', 'Geschenkpapier'],
  ['Greeting card', 'Glückwunschkarte'], ['Envelopes', 'Briefumschläge'], ['Pens', 'Kugelschreiber'], ['Coffee filters', 'Kaffeefilter'], ['Water filter', 'Wasserfilter'],
  ['Clothes pegs', 'Wäscheklammern'], ['Vacuum cleaner bags', 'Staubsaugerbeutel'], ['Washing-up brush', 'Spülbürste'], ['Hand sanitiser', 'Handdesinfektion'], ['Shoe polish', 'Schuhcreme'],
  ['Potting soil', 'Blumenerde'], ['Plant food', 'Pflanzendünger'], ['Vitamins', 'Vitamine'], ['Cough sweets', 'Hustenbonbons'],
];
const brands: Pair[] = [
  // Brands that people write for the thing itself, last, so the plain words come first ("tem" offers Tempeh before
  // Tempo), each only in the language where it's said (Sellotape in English, Tixo in German). Never another name of a
  // plain word, either way: "Frischkä" stays with cream cheese, "Q-tips" is not Cotton buds
  ['Philadelphia', 'Philadelphia'], ['Nutella', 'Nutella'], [null, 'Tempo'], ['Kleenex', 'Kleenex'], [null, 'Tesa'],
  [null, 'Uhu'], ['Post-its', 'Post-its'], [null, 'Labello'], [null, 'Hansaplast'],
  [null, 'Zewa'], [null, 'Maggi'], ['Nesquik', 'Nesquik'], [null, 'Ovomaltine'], ['Haribo', 'Haribo'],
  ['Pringles', 'Pringles'], ['Red Bull', 'Red Bull'], [null, 'Almdudler'], [null, 'Manner Schnitten'],
  ['Coca-Cola', 'Coca-Cola'], [null, 'Milka'], ['Kinder', 'Kinder'], [null, 'Harry'], [null, 'Funny-Frisch'],
  [null, 'Müllermilch'], ['Warburtons', null], ['Walkers', null], ['Lay\'s', null], ['Doritos', 'Doritos'],
  ['Cheerios', null], ['Oreo', 'Oreo'], ['M&M\'s', 'M&M\'s'], ['Reese\'s', null], ['Sellotape', null],
  ['Biro', null], ['Elastoplast', null], ['Tipp-Ex', 'Tipp-Ex'], ['Pritt Stick', null], ['Pot Noodle', null],
  ['Band-Aid', null], ['Q-tips', null], ['Saran wrap', null], ['Ziploc', null], ['Jell-O', null],
  ['Popsicle', null], ['Kool-Aid', null], ['ChapStick', null], ['Clorox', null], ['Lysol', null],
  ['Scotch tape', null], ['Vaseline', 'Vaseline'], [null, 'Tixo'], [null, 'Edding'], [null, 'Wettex'],
];

const entries: Pair[] = [
  // Fruit
  ['Apples', 'Äpfel'], ['Apricots', 'Aprikosen'], ['Avocados', 'Avocados'], ['Bananas', 'Bananen'], ['Blackberries', 'Brombeeren'],
  ['Blueberries', 'Heidelbeeren'], ['Cherries', 'Kirschen'], ['Clementines', 'Clementinen'], ['Dates', 'Datteln'], ['Figs', 'Feigen'],
  ['Grapefruit', 'Grapefruit'], ['Grapes', 'Weintrauben'], ['Kiwis', 'Kiwis'], ['Lemons', 'Zitronen'], ['Limes', 'Limetten'],
  ['Mangos', 'Mangos'], ['Melon', 'Melone'], ['Nectarines', 'Nektarinen'], ['Oranges', 'Orangen'], ['Peaches', 'Pfirsiche'],
  ['Pears', 'Birnen'], ['Pineapple', 'Ananas'], ['Plums', 'Pflaumen'], ['Pomegranate', 'Granatapfel'], ['Raspberries', 'Himbeeren'],
  ['Rhubarb', 'Rhabarber'], ['Strawberries', 'Erdbeeren'], ['Watermelon', 'Wassermelone'], ['Raisins', 'Rosinen'],
  // Vegetables
  ['Asparagus', 'Spargel'], ['Aubergine', 'Aubergine'], ['Beetroot', 'Rote Bete'], ['Broccoli', 'Brokkoli'], ['Brussels sprouts', 'Rosenkohl'],
  ['Butternut squash', 'Butternusskürbis'], ['Cabbage', 'Weißkohl'], ['Carrots', 'Karotten'], ['Cauliflower', 'Blumenkohl'], ['Celeriac', 'Knollensellerie'],
  ['Celery', 'Staudensellerie'], ['Cherry tomatoes', 'Kirschtomaten'], ['Chillies', 'Chilischoten'], ['Corn on the cob', 'Maiskolben'], ['Courgettes', 'Zucchini'],
  ['Cucumber', 'Gurke'], ['Fennel', 'Fenchel'], ['Garlic', 'Knoblauch'], ['Ginger', 'Ingwer'], ['Green beans', 'Grüne Bohnen'],
  ['Kale', 'Grünkohl'], ['Kohlrabi', 'Kohlrabi'], ['Leeks', 'Lauch'], ['Lettuce', 'Kopfsalat'], ['Lamb\'s lettuce', 'Feldsalat'],
  ['Mushrooms', 'Champignons'], ['Onions', 'Zwiebeln'], ['Parsnips', 'Pastinaken'], ['Peas', 'Erbsen'], ['Peppers', 'Paprika'],
  ['Potatoes', 'Kartoffeln'], ['Sweet potatoes', 'Süßkartoffeln'], ['Pumpkin', 'Kürbis'], ['Radishes', 'Radieschen'], ['Red cabbage', 'Rotkohl'],
  ['Red onions', 'Rote Zwiebeln'], ['Rocket', 'Rucola'], ['Shallots', 'Schalotten'], ['Spinach', 'Spinat'], ['Spring onions', 'Frühlingszwiebeln'],
  ['Tomatoes', 'Tomaten'], ['Turnips', 'Rüben'], ['Iceberg lettuce', 'Eisbergsalat'], ['Romaine lettuce', 'Römersalat'], ['Bean sprouts', 'Sojasprossen'],
  // Herbs
  ['Basil', 'Basilikum'], ['Chives', 'Schnittlauch'], ['Coriander', 'Koriander'], ['Dill', 'Dill'], ['Mint', 'Minze'],
  ['Oregano', 'Oregano'], ['Parsley', 'Petersilie'], ['Rosemary', 'Rosmarin'], ['Sage', 'Salbei'], ['Thyme', 'Thymian'],
  // Dairy and eggs
  ['Butter', 'Butter'], ['Buttermilk', 'Buttermilch'], ['Cheddar', 'Cheddar'], ['Cottage cheese', 'Hüttenkäse'], ['Cream', 'Sahne'],
  ['Cream cheese', 'Frischkäse'], ['Crème fraîche', 'Crème fraîche'], ['Eggs', 'Eier'], ['Feta', 'Feta'], ['Goat\'s cheese', 'Ziegenkäse'],
  ['Gouda', 'Gouda'], ['Greek yoghurt', 'Griechischer Joghurt'], ['Grated cheese', 'Reibekäse'], ['Halloumi', 'Halloumi'], ['Mascarpone', 'Mascarpone'],
  ['Milk', 'Milch'], ['Mozzarella', 'Mozzarella'], ['Oat milk', 'Hafermilch'], ['Parmesan', 'Parmesan'], ['Quark', 'Quark'],
  ['Ricotta', 'Ricotta'], ['Sour cream', 'Saure Sahne'], ['Yoghurt', 'Joghurt'], ['Soy milk', 'Sojamilch'], ['Almond milk', 'Mandelmilch'],
  // Meat and fish
  ['Bacon', 'Speck'], ['Beef mince', 'Rinderhack'], ['Chicken breast', 'Hähnchenbrust'], ['Chicken thighs', 'Hähnchenschenkel'], ['Chorizo', 'Chorizo'],
  ['Cod', 'Kabeljau'], ['Ham', 'Schinken'], ['Mince', 'Hackfleisch'], ['Pork chops', 'Schweinekoteletts'], ['Prawns', 'Garnelen'],
  ['Salami', 'Salami'], ['Salmon', 'Lachs'], ['Sausages', 'Würstchen'], ['Steak', 'Steak'], ['Tuna', 'Thunfisch'],
  ['Turkey', 'Pute'], ['Lamb', 'Lammfleisch'], ['Smoked salmon', 'Räucherlachs'], ['Tofu', 'Tofu'], ['Tempeh', 'Tempeh'],
  // Bakery
  ['Bagels', 'Bagels'], ['Bread', 'Brot'], ['Bread rolls', 'Brötchen'], ['Croissants', 'Croissants'], ['Pitta bread', 'Fladenbrot'],
  ['Sourdough', 'Sauerteigbrot'], ['Toast', 'Toastbrot'], ['Tortillas', 'Tortillas'], ['Wholemeal bread', 'Vollkornbrot'], ['Pretzels', 'Brezeln'],
  // Pantry
  ['Almonds', 'Mandeln'], ['Baking powder', 'Backpulver'], ['Baking soda', 'Natron'], ['Basmati rice', 'Basmatireis'], ['Black beans', 'Schwarze Bohnen'],
  ['Breadcrumbs', 'Semmelbrösel'], ['Brown sugar', 'Brauner Zucker'], ['Cashews', 'Cashewkerne'], ['Chickpeas', 'Kichererbsen'], ['Chocolate', 'Schokolade'],
  ['Cocoa powder', 'Kakaopulver'], ['Coconut milk', 'Kokosmilch'], ['Cornflour', 'Speisestärke'], ['Couscous', 'Couscous'], ['Dark chocolate', 'Zartbitterschokolade'],
  ['Dried yeast', 'Trockenhefe'], ['Flour', 'Mehl'], ['Hazelnuts', 'Haselnüsse'], ['Honey', 'Honig'], ['Icing sugar', 'Puderzucker'],
  ['Jam', 'Marmelade'], ['Kidney beans', 'Kidneybohnen'], ['Lentils', 'Linsen'], ['Maple syrup', 'Ahornsirup'], ['Muesli', 'Müsli'],
  ['Noodles', 'Nudeln'], ['Oats', 'Haferflocken'], ['Olive oil', 'Olivenöl'], ['Pasta', 'Pasta'], ['Peanut butter', 'Erdnussbutter'],
  ['Peanuts', 'Erdnüsse'], ['Pine nuts', 'Pinienkerne'], ['Polenta', 'Polenta'], ['Quinoa', 'Quinoa'], ['Rice', 'Reis'],
  ['Risotto rice', 'Risottoreis'], ['Rapeseed oil', 'Rapsöl'], ['Sesame seeds', 'Sesam'], ['Spaghetti', 'Spaghetti'], ['Sugar', 'Zucker'],
  ['Sunflower oil', 'Sonnenblumenöl'], ['Sunflower seeds', 'Sonnenblumenkerne'], ['Vanilla sugar', 'Vanillezucker'], ['Vanilla extract', 'Vanilleextrakt'], ['Walnuts', 'Walnüsse'],
  ['Yeast', 'Hefe'], ['Cornflakes', 'Cornflakes'], ['Crackers', 'Cracker'], ['Crisps', 'Chips'], ['Biscuits', 'Kekse'],
  ['Tinned tomatoes', 'Dosentomaten'], ['Passata', 'Passierte Tomaten'], ['Tomato paste', 'Tomatenmark'], ['Sweetcorn', 'Mais'], ['Olives', 'Oliven'],
  ['Capers', 'Kapern'], ['Pickles', 'Essiggurken'], ['Stock cubes', 'Brühwürfel'], ['Vegetable stock', 'Gemüsebrühe'], ['Chicken stock', 'Hühnerbrühe'],
  ['Gnocchi', 'Gnocchi'], ['Lasagne sheets', 'Lasagneplatten'], ['Rice noodles', 'Reisnudeln'], ['Puff pastry', 'Blätterteig'], ['Shortcrust pastry', 'Mürbeteig'],
  // Seasonings and sauces
  ['Balsamic vinegar', 'Balsamico'], ['Black pepper', 'Schwarzer Pfeffer'], ['Chilli flakes', 'Chiliflocken'], ['Cinnamon', 'Zimt'], ['Cumin', 'Kreuzkümmel'],
  ['Curry paste', 'Currypaste'], ['Curry powder', 'Currypulver'], ['Fish sauce', 'Fischsauce'], ['Ketchup', 'Ketchup'], ['Mayonnaise', 'Mayonnaise'],
  ['Mustard', 'Senf'], ['Nutmeg', 'Muskatnuss'], ['Paprika powder', 'Paprikapulver'], ['Pesto', 'Pesto'], ['Salt', 'Salz'],
  ['Soy sauce', 'Sojasauce'], ['Sriracha', 'Sriracha'], ['Tahini', 'Tahini'], ['Turmeric', 'Kurkuma'], ['Vinegar', 'Essig'],
  ['White wine vinegar', 'Weißweinessig'], ['Worcestershire sauce', 'Worcestershiresauce'], ['Sesame oil', 'Sesamöl'], ['Bay leaves', 'Lorbeerblätter'], ['Garam masala', 'Garam Masala'],
  // Frozen
  ['Frozen berries', 'TK-Beeren'], ['Frozen peas', 'TK-Erbsen'], ['Frozen spinach', 'TK-Spinat'], ['Ice cream', 'Eis'], ['Frozen pizza', 'Tiefkühlpizza'],
  // Drinks
  ['Apple juice', 'Apfelsaft'], ['Beer', 'Bier'], ['Coffee', 'Kaffee'], ['Coffee beans', 'Kaffeebohnen'], ['Orange juice', 'Orangensaft'],
  ['Red wine', 'Rotwein'], ['Sparkling water', 'Sprudelwasser'], ['Tea', 'Tee'], ['Water', 'Wasser'], ['White wine', 'Weißwein'],
  ...household,
  // What the official price baskets name that wasn't here yet (ONS 2026, BLS CPI, Destatis, Statistik Austria 2026):
  // see the review linked in docs/features/grocery-list.md
  // Fruit and vegetables
  ['Swede', 'Steckrüben'], ['Cantaloupe', 'Cantaloupe-Melone'], ['Honeydew melon', 'Honigmelone'],
  // Ready meals, chilled and frozen
  ['Ready meals', 'Fertiggerichte'], ['Soup', 'Suppe'], ['Tinned soup', 'Dosensuppe'], ['Packet soup', 'Tütensuppe'], ['Instant noodles', 'Instantnudeln'],
  ['Mashed potato', 'Kartoffelpüree'], ['Sandwiches', 'Sandwiches'], ['Quiche', 'Quiche'], ['Pizza', 'Pizza'], ['Pies', 'Pasteten'],
  ['Garlic bread', 'Knoblauchbrot'], ['Chicken nuggets', 'Chicken Nuggets'], ['Chicken kievs', 'Hähnchen Kiew'], ['Veggie burgers', 'Veggie-Burger'], ['Veggie sausages', 'Vegane Würstchen'],
  ['Stir-fry vegetables', 'Wok-Gemüse'], ['Coleslaw', 'Krautsalat'], ['Potato salad', 'Kartoffelsalat'], ['Ice lollies', 'Eis am Stiel'], ['Yorkshire puddings', null],
  // Meat, cold cuts and fish
  ['Roasting joint', 'Braten'], ['Stewing beef', 'Gulaschfleisch'], ['Beef for boiling', 'Suppenfleisch'], ['Beef roulades', 'Rinderrouladen'], ['Pork escalopes', 'Schweineschnitzel'],
  ['Smoked pork loin', 'Kassler'], ['Gyros', 'Gyros'], ['Burgers', 'Burger-Patties'], ['Ground turkey', 'Putenhack'], ['Italian sausage', 'Salsiccia'],
  ['Pepperoni', 'Pepperoni-Salami'], ['Bologna', 'Fleischwurst'], ['Cooked ham', 'Kochschinken'], ['Sliced turkey', 'Putenaufschnitt'], ['Meat salad', 'Fleischsalat'],
  [null, 'Extrawurst'], ['Pulled pork', 'Pulled Pork'], ['Corned beef', 'Corned Beef'], ['Gammon', null], ['Imitation crab', 'Surimi'],
  ['Beef jerky', 'Beef Jerky'], ['Pork scratchings', null],
  // Dairy
  ['Long-life milk', 'H-Milch'], ['Skimmed milk', 'Magermilch'], ['Semi-skimmed milk', 'Fettarme Milch'], ['Whole milk', 'Vollmilch'], ['Chocolate milk', 'Kakao'],
  ['Fruit yoghurt', 'Fruchtjoghurt'], ['Dessert pots', 'Pudding'], ['Cheese spread', 'Streichkäse'], ['Fromage frais', null], ['Baby formula', 'Säuglingsmilch'],
  // Bakery and baking
  ['Muffins', 'Muffins'], ['Doughnuts', 'Donuts'], ['Cinnamon rolls', 'Zimtschnecken'], ['Waffles', 'Waffeln'], ['Bake-at-home rolls', 'Aufbackbrötchen'],
  ['Sweet plaited bread', 'Hefezopf'], ['Quark pastry', 'Topfengolatsche'], ['Sponge cake', 'Rührkuchen'], ['Cake mix', 'Backmischung'], ['Pancake mix', 'Pfannkuchen-Mischung'],
  ['Icing', 'Zuckerguss'], ['Cake glaze', 'Tortenguss'], ['Gravy thickener', 'Soßenbinder'], ['Dumpling mix', 'Kloßteig'],
  // Pantry
  ['Baked beans', 'Baked Beans'], ['Tinned fruit', 'Dosenobst'], ['Tinned vegetables', 'Dosengemüse'], ['Dried fruit', 'Trockenobst'], ['Pasta sauce', 'Nudelsoße'],
  ['Salsa', 'Salsa'], ['Refried beans', 'Refried Beans'], ['Taco shells', 'Taco-Schalen'], ['Chutney', 'Chutney'], ['Antipasti', 'Antipasti'],
  ['Vegetable oil', 'Pflanzenöl'], ['Vegetable fat', 'Pflanzenfett'], ['Lard', 'Schmalz'], ['Cornmeal', 'Maismehl'], ['Pancake syrup', 'Pancake-Sirup'],
  ['Chocolate syrup', 'Schokoladensirup'], ['Jelly', 'Wackelpudding'],
  // Snacks and sweets
  ['Rice cakes', 'Reiswaffeln'], ['Microwave popcorn', 'Mikrowellenpopcorn'], ['Protein bars', 'Proteinriegel'], ['Boxed chocolates', 'Pralinen'], ['Fruit gums', 'Fruchtgummi'],
  // Drinks
  ['Soft drinks', 'Softdrinks'], ['Energy drinks', 'Energydrinks'], ['Flavoured water', 'Wasser mit Geschmack'], ['Smoothies', 'Smoothies'], ['Iced coffee', 'Eiskaffee'],
  ['Ginger ale', 'Ginger Ale'], ['Root beer', null], ['Multivitamin juice', 'Multivitaminsaft'], ['Vegetable juice', 'Gemüsesaft'], ['Lager', 'Helles'],
  ['Ale', null], ['Stout', null], ['Wheat beer', 'Weizenbier'], ['Malt beer', 'Malzbier'], ['Shandy', 'Radler'],
  ['Cream liqueur', 'Sahnelikör'], ['Pre-mixed drinks', 'Mixgetränke'], ['Tequila', 'Tequila'],
  ...householdMore,
  // More fruit
  ['Blood oranges', 'Blutorangen'], ['Cranberries', 'Cranberrys'], ['Currants', 'Johannisbeeren'], ['Gooseberries', 'Stachelbeeren'], ['Elderberries', 'Holunderbeeren'],
  ['Lychees', 'Litschis'], ['Papaya', 'Papaya'], ['Passion fruit', 'Maracujas'], ['Persimmons', 'Kakis'], ['Physalis', 'Physalis'],
  ['Quinces', 'Quitten'], ['Starfruit', 'Sternfrucht'], ['Dragon fruit', 'Drachenfrucht'], ['Guavas', 'Guaven'], ['Kumquats', 'Kumquats'],
  ['Mandarins', 'Mandarinen'], ['Plantains', 'Kochbananen'], ['Coconut', 'Kokosnuss'], ['Prunes', 'Trockenpflaumen'], ['Dried apricots', 'Getrocknete Aprikosen'],
  ['Dried cranberries', 'Getrocknete Cranberrys'], ['Sultanas', 'Sultaninen'], ['Candied peel', 'Zitronat'], ['Sour cherries', 'Sauerkirschen'],
  // More vegetables
  ['Artichokes', 'Artischocken'], ['Bok choy', 'Pak Choi'], ['Chicory', 'Chicorée'], ['Chinese cabbage', 'Chinakohl'], ['Endive', 'Endiviensalat'],
  ['Frisée', 'Friséesalat'], ['Radicchio', 'Radicchio'], ['Savoy cabbage', 'Wirsing'], ['Swiss chard', 'Mangold'], ['Watercress', 'Brunnenkresse'],
  ['Cress', 'Kresse'], ['Jerusalem artichokes', 'Topinambur'], ['Salsify', 'Schwarzwurzeln'], ['Parsley root', 'Petersilienwurzel'], ['Horseradish', 'Meerrettich'],
  ['Black radish', 'Rettich'], ['Daikon', 'Weißer Rettich'], ['Okra', 'Okra'], ['Edamame', 'Edamame'], ['Mangetout', 'Zuckerschoten'],
  ['Sugar snap peas', 'Zuckererbsen'], ['Broad beans', 'Dicke Bohnen'], ['Runner beans', 'Stangenbohnen'], ['Wax beans', 'Wachsbohnen'], ['Hokkaido pumpkin', 'Hokkaido-Kürbis'],
  ['Spaghetti squash', 'Spaghettikürbis'], ['Yams', 'Yamswurzeln'], ['Cassava', 'Maniok'],
  ['Bamboo shoots', 'Bambussprossen'], ['Water chestnuts', 'Wasserkastanien'], ['Romanesco', 'Romanesco'], ['Tenderstem broccoli', 'Brokkolini'],
  ['Wild garlic', 'Bärlauch'], ['Lemongrass', 'Zitronengras'], ['Galangal', 'Galgant'], ['Fresh turmeric', 'Kurkumawurzel'], ['Jalapeños', 'Jalapeños'],
  ['Padrón peppers', 'Pimientos de Padrón'], ['Pointed peppers', 'Spitzpaprika'], ['Beef tomatoes', 'Fleischtomaten'], ['Vine tomatoes', 'Rispentomaten'], ['New potatoes', 'Frühkartoffeln'],
  ['Waxy potatoes', 'Festkochende Kartoffeln'], ['Floury potatoes', 'Mehligkochende Kartoffeln'], ['Baby spinach', 'Babyspinat'], ['Mixed salad', 'Salatmischung'], ['Microgreens', 'Microgreens'],
  ['Alfalfa sprouts', 'Alfalfasprossen'],
  ['Sorrel', 'Sauerampfer'], ['Red chillies', 'Rote Chilis'],
  ['Bird\'s eye chillies', 'Thai-Chilis'], ['Shiitake mushrooms', 'Shiitake-Pilze'], ['Oyster mushrooms', 'Austernpilze'], ['Chanterelles', 'Pfifferlinge'], ['Porcini', 'Steinpilze'],
  ['Dried porcini', 'Getrocknete Steinpilze'], ['Enoki mushrooms', 'Enoki-Pilze'], ['King oyster mushrooms', 'Kräuterseitlinge'], ['Brown mushrooms', 'Braune Champignons'],

  // More herbs
  ['Tarragon', 'Estragon'], ['Marjoram', 'Majoran'], ['Lovage', 'Liebstöckel'], ['Chervil', 'Kerbel'], ['Savory', 'Bohnenkraut'],
  ['Lemon balm', 'Zitronenmelisse'], ['Thai basil', 'Thai-Basilikum'], ['Curry leaves', 'Curryblätter'], ['Kaffir lime leaves', 'Kaffirlimettenblätter'],
  ['Edible flowers', 'Essbare Blüten'], ['Lemon thyme', 'Zitronenthymian'], ['Herbs for green sauce', 'Frankfurter Kräuter'],
  // More dairy and eggs
  ['Blue cheese', 'Blauschimmelkäse'], ['Brie', 'Brie'], ['Camembert', 'Camembert'], ['Emmental', 'Emmentaler'], ['Gruyère', 'Gruyère'],
  ['Comté', 'Comté'], ['Manchego', 'Manchego'], ['Pecorino', 'Pecorino'], ['Gorgonzola', 'Gorgonzola'], ['Burrata', 'Burrata'],
  ['Raclette cheese', 'Raclettekäse'], ['Mountain cheese', 'Bergkäse'], ['Tilsiter', 'Tilsiter'], ['Limburger', 'Limburger'], ['Paneer', 'Paneer'],
  ['Labneh', 'Labneh'], ['Skyr', 'Skyr'], ['Kefir', 'Kefir'], ['Single cream', 'Kaffeesahne'],
  ['Sour milk', 'Dickmilch'], ['Evaporated milk', 'Kondensmilch'], ['Condensed milk', 'Gezuckerte Kondensmilch'], ['Lactose-free milk', 'Laktosefreie Milch'], ['Goat\'s milk', 'Ziegenmilch'],
  ['Rice milk', 'Reismilch'], ['Coconut yoghurt', 'Kokosjoghurt'], ['Ghee', 'Ghee'], ['Clarified butter', 'Butterschmalz'], ['Salted butter', 'Gesalzene Butter'],
  ['Margarine', 'Margarine'], ['Vegan butter', 'Vegane Butter'], ['Quail eggs', 'Wachteleier'], ['Free-range eggs', 'Freilandeier'], ['Cream cheese with herbs', 'Kräuterfrischkäse'],
  ['Cheese slices', 'Käsescheiben'], ['Grated Parmesan', 'Geriebener Parmesan'], ['Whipping cream', 'Schlagsahne'], ['Thick sour cream', 'Schmand'],
  // More meat and fish
  ['Duck breast', 'Entenbrust'], ['Whole duck', 'Ente'], ['Goose', 'Gans'], ['Venison', 'Hirschfleisch'],
  ['Rabbit', 'Kaninchen'], ['Veal', 'Kalbfleisch'], ['Veal escalopes', 'Kalbsschnitzel'], ['Pork belly', 'Schweinebauch'], ['Pork tenderloin', 'Schweinefilet'],
  ['Pork shoulder', 'Schweineschulter'], ['Pork mince', 'Schweinehack'], ['Mixed mince', 'Gemischtes Hackfleisch'], ['Lamb mince', 'Lammhack'], ['Lamb chops', 'Lammkoteletts'],
  ['Leg of lamb', 'Lammkeule'], ['Beef fillet', 'Rinderfilet'], ['Brisket', 'Rinderbrust'], ['Beef shin', 'Beinscheibe'], ['Oxtail', 'Ochsenschwanz'],
  ['Short ribs', 'Short Ribs'], ['Spare ribs', 'Spareribs'], ['Whole chicken', 'Hähnchen'], ['Chicken wings', 'Hähnchenflügel'], ['Chicken drumsticks', 'Hähnchenkeulen'],
  ['Chicken liver', 'Hühnerleber'], ['Calf\'s liver', 'Kalbsleber'], ['Turkey breast', 'Putenbrust'], ['Prosciutto', 'Prosciutto'], ['Parma ham', 'Parmaschinken'],
  ['Serrano ham', 'Serranoschinken'], ['Pancetta', 'Pancetta'], ['Mortadella', 'Mortadella'], ['Black pudding', 'Blutwurst'],
  ['Liver sausage', 'Leberwurst'], ['Frankfurters', 'Frankfurter Würstchen'], ['Bratwurst', 'Bratwurst'], ['Merguez', 'Merguez'], ['Anchovies', 'Sardellen'],
  ['Sardines', 'Sardinen'], ['Mackerel', 'Makrele'], ['Smoked mackerel', 'Geräucherte Makrele'], ['Trout', 'Forelle'], ['Smoked trout', 'Räucherforelle'],
  ['Sea bass', 'Wolfsbarsch'], ['Sea bream', 'Dorade'], ['Halibut', 'Heilbutt'], ['Haddock', 'Schellfisch'], ['Pollock', 'Seelachs'],
  ['Plaice', 'Scholle'], ['Monkfish', 'Seeteufel'], ['Swordfish', 'Schwertfisch'], ['Pike-perch', 'Zander'], ['Carp', 'Karpfen'],
  ['Herring', 'Hering'], ['Pickled herring', 'Matjes'], ['Squid', 'Tintenfisch'], ['Octopus', 'Oktopus'], ['Mussels', 'Miesmuscheln'],
  ['Clams', 'Venusmuscheln'], ['Scallops', 'Jakobsmuscheln'], ['Oysters', 'Austern'], ['Crab', 'Krabben'], ['Lobster', 'Hummer'],
  ['Crayfish', 'Flusskrebse'], ['Fish fingers', 'Fischstäbchen'], ['Seitan', 'Seitan'], ['Vegan mince', 'Veganes Hack'],
  ['Smoked tofu', 'Räuchertofu'], ['Silken tofu', 'Seidentofu'],
  // More bakery
  ['Baguette', 'Baguette'], ['Ciabatta', 'Ciabatta'], ['Focaccia', 'Focaccia'], ['Rye bread', 'Roggenbrot'], ['Pumpernickel', 'Pumpernickel'],
  ['Brioche', 'Brioche'], ['Naan', 'Naan'], ['Flatbread', 'Fladen'], ['Crispbread', 'Knäckebrot'], ['Rusks', 'Zwieback'],
  ['Burger buns', 'Burgerbrötchen'], ['Hot dog buns', 'Hotdog-Brötchen'], ['English muffins', 'Englische Muffins'], ['Crumpets', 'Crumpets'], ['Gluten-free bread', 'Glutenfreies Brot'],
  ['Pizza dough', 'Pizzateig'], ['Filo pastry', 'Filoteig'], ['Yufka', 'Yufka'], ['Spring roll wrappers', 'Frühlingsrollenteig'], ['Wonton wrappers', 'Wan-Tan-Blätter'],
  ['Rice paper', 'Reispapier'], ['Cake', 'Kuchen'], ['Pretzel sticks', 'Salzstangen'],
  // More pantry
  ['Spelt flour', 'Dinkelmehl'], ['Wholemeal flour', 'Vollkornmehl'], ['Rye flour', 'Roggenmehl'], ['Bread flour', null], ['Self-raising flour', null],
  ['Almond flour', 'Mandelmehl'], ['Ground almonds', 'Gemahlene Mandeln'], ['Ground hazelnuts', 'Gemahlene Haselnüsse'], ['Coconut flour', 'Kokosmehl'], ['Buckwheat flour', 'Buchweizenmehl'],
  ['Chickpea flour', 'Kichererbsenmehl'], ['Rice flour', 'Reismehl'], ['Semolina', 'Grieß'], ['Durum wheat semolina', 'Hartweizengrieß'], ['Buckwheat', 'Buchweizen'],
  ['Bulgur', 'Bulgur'], ['Millet', 'Hirse'], ['Pearl barley', 'Graupen'], ['Spelt', 'Dinkel'],
  ['Amaranth', 'Amaranth'], ['Chia seeds', 'Chiasamen'], ['Flaxseeds', 'Leinsamen'], ['Hemp seeds', 'Hanfsamen'], ['Pumpkin seeds', 'Kürbiskerne'],
  ['Poppy seeds', 'Mohn'], ['Psyllium husks', 'Flohsamenschalen'], ['Wild rice', 'Wildreis'], ['Brown rice', 'Naturreis'], ['Jasmine rice', 'Jasminreis'],
  ['Sushi rice', 'Sushireis'], ['Pudding rice', 'Milchreis'], ['Glutinous rice', 'Klebreis'], ['Red lentils', 'Rote Linsen'], ['Beluga lentils', 'Belugalinsen'],
  ['Puy lentils', 'Berglinsen'], ['Split peas', 'Schälerbsen'], ['White beans', 'Weiße Bohnen'], ['Butter beans', 'Butterbohnen'], ['Borlotti beans', 'Borlottibohnen'],
  ['Mung beans', 'Mungbohnen'], ['Adzuki beans', 'Adzukibohnen'], ['Pistachios', 'Pistazien'], ['Pecans', 'Pekannüsse'], ['Macadamia nuts', 'Macadamianüsse'],
  ['Brazil nuts', 'Paranüsse'], ['Chestnuts', 'Maronen'], ['Flaked almonds', 'Mandelblättchen'], ['Desiccated coconut', 'Kokosraspeln'], ['Marzipan', 'Marzipan'],
  ['Nougat', 'Nougat'], ['Almond butter', 'Mandelmus'], ['Hazelnut spread', 'Nuss-Nougat-Creme'], ['Milk chocolate', 'Vollmilchschokolade'], ['White chocolate', 'Weiße Schokolade'],
  ['Chocolate chips', 'Schokodrops'], ['Couverture', 'Kuvertüre'], ['Sprinkles', 'Streusel'], ['Gelatine', 'Gelatine'], ['Agar agar', 'Agar-Agar'],
  ['Jam sugar', 'Gelierzucker'], ['Custard powder', 'Puddingpulver'], ['Caster sugar', 'Feinzucker'], ['Demerara sugar', 'Rohrzucker'], ['Coconut sugar', 'Kokosblütenzucker'],
  ['Molasses', 'Melasse'], ['Agave syrup', 'Agavendicksaft'],
  ['Sweetener', 'Süßstoff'], ['Vanilla pods', 'Vanilleschoten'], ['Almond extract', 'Bittermandelaroma'], ['Rose water', 'Rosenwasser'], ['Orange blossom water', 'Orangenblütenwasser'],
  ['Food colouring', 'Lebensmittelfarbe'], ['Cream of tartar', 'Weinstein'], ['Fresh yeast', 'Frischhefe'], ['Sourdough starter', 'Sauerteig'], ['Ramen noodles', 'Ramen-Nudeln'],
  ['Udon noodles', 'Udon-Nudeln'], ['Soba noodles', 'Soba-Nudeln'], ['Glass noodles', 'Glasnudeln'], ['Egg noodles', 'Eiernudeln'], ['Spätzle', 'Spätzle'],
  ['Tortellini', 'Tortellini'], ['Ravioli', 'Ravioli'], ['Penne', 'Penne'], ['Fusilli', 'Fusilli'], ['Rigatoni', 'Rigatoni'],
  ['Tagliatelle', 'Tagliatelle'], ['Linguine', 'Linguine'], ['Orzo', 'Kritharaki'], ['Cannelloni', 'Cannelloni'], ['Gluten-free pasta', 'Glutenfreie Nudeln'],
  ['Tinned chickpeas', 'Kichererbsen aus der Dose'], ['Tinned tuna', 'Thunfisch aus der Dose'], ['Tinned peaches', 'Dosenpfirsiche'], ['Sun-dried tomatoes', 'Getrocknete Tomaten'], ['Roasted peppers', 'Geröstete Paprika'],
  ['Artichoke hearts', 'Artischockenherzen'], ['Jalapeño slices', 'Jalapeño-Scheiben'], ['Sauerkraut', 'Sauerkraut'], ['Kimchi', 'Kimchi'], ['Pickled ginger', 'Eingelegter Ingwer'],
  ['Silverskin onions', 'Perlzwiebeln'], ['Coconut cream', 'Kokoscreme'], ['Tomato sauce', 'Tomatensauce'], ['Pizza sauce', 'Pizzasauce'], ['Gravy granules', 'Bratensoße'],
  ['Beef stock', 'Rinderbrühe'], ['Fish stock', 'Fischfond'], ['Dashi', 'Dashi'], ['Miso paste', 'Misopaste'], ['Nori', 'Nori-Algen'],
  ['Kombu', 'Kombu'], ['Wakame', 'Wakame'], ['Panko', 'Pankomehl'], ['Croutons', 'Croûtons'], ['Granola', 'Granola'],
  ['Porridge oats', 'Zarte Haferflocken'], ['Popcorn kernels', 'Popcornmais'], ['Tortilla chips', 'Tortillachips'], ['Salted peanuts', 'Gesalzene Erdnüsse'],
  ['Trail mix', 'Studentenfutter'], ['Dried figs', 'Getrocknete Feigen'], ['Dried mango', 'Getrocknete Mango'], ['Medjool dates', 'Medjool-Datteln'], ['Olive tapenade', 'Tapenade'],
  ['Hummus', 'Hummus'], ['Baby food', 'Babynahrung'], ['Protein powder', 'Proteinpulver'],
  // Sweets and snacks
  ['Chewing gum', 'Kaugummi'], ['Gummy bears', 'Gummibärchen'], ['Sweets', 'Bonbons'], ['Liquorice', 'Lakritz'], ['Cereal bars', 'Müsliriegel'],
  ['Peanut puffs', 'Erdnussflips'], ['Chocolate bars', 'Schokoriegel'], ['Marshmallows', 'Marshmallows'], ['Mints', 'Pfefferminzbonbons'],
  // More oils, vinegar and seasonings
  ['Avocado oil', 'Avocadoöl'], ['Coconut oil', 'Kokosöl'], ['Walnut oil', 'Walnussöl'], ['Pumpkin seed oil', 'Kürbiskernöl'], ['Linseed oil', 'Leinöl'],
  ['Truffle oil', 'Trüffelöl'], ['Frying oil', 'Frittieröl'], ['Cooking spray', 'Backspray'], ['Apple cider vinegar', 'Apfelessig'], ['Red wine vinegar', 'Rotweinessig'],
  ['Rice vinegar', 'Reisessig'], ['Sherry vinegar', 'Sherryessig'], ['Mirin', 'Mirin'], ['Sake', 'Sake'], ['Shaoxing wine', 'Shaoxing-Reiswein'],
  ['Oyster sauce', 'Austernsauce'], ['Hoisin sauce', 'Hoisinsauce'], ['Sweet chilli sauce', 'Süße Chilisauce'], ['Teriyaki sauce', 'Teriyakisauce'], ['Tamari', 'Tamari'],
  ['Gochujang', 'Gochujang'], ['Harissa', 'Harissa'], ['Sambal oelek', 'Sambal Oelek'], ['Chilli oil', 'Chiliöl'], ['Hot sauce', 'Scharfe Soße'],
  ['Tabasco', 'Tabasco'], ['Barbecue sauce', 'Barbecuesauce'], ['Cranberry sauce', 'Preiselbeeren'], ['Apple sauce', 'Apfelmus'],
  ['Wholegrain mustard', 'Körniger Senf'], ['Dijon mustard', 'Dijonsenf'], ['Sweet mustard', 'Süßer Senf'], ['Horseradish sauce', 'Sahnemeerrettich'], ['Salad dressing', 'Salatdressing'],
  ['Liquid smoke', 'Flüssigrauch'], ['Nutritional yeast', 'Hefeflocken'], ['Sea salt', 'Meersalz'], ['Flaky salt', 'Salzflocken'], ['Smoked salt', 'Rauchsalz'],
  ['White pepper', 'Weißer Pfeffer'], ['Peppercorns', 'Pfefferkörner'], ['Pink peppercorns', 'Rosa Beeren'], ['Szechuan pepper', 'Szechuanpfeffer'], ['Cayenne pepper', 'Cayennepfeffer'],
  ['Smoked paprika', 'Geräuchertes Paprikapulver'], ['Chilli powder', 'Chilipulver'], ['Allspice', 'Piment'], ['Cardamom', 'Kardamom'], ['Cloves', 'Nelken'],
  ['Star anise', 'Sternanis'], ['Fennel seeds', 'Fenchelsamen'], ['Coriander seeds', 'Koriandersamen'], ['Caraway seeds', 'Kümmel'], ['Mustard seeds', 'Senfsaat'],
  ['Fenugreek', 'Bockshornklee'], ['Saffron', 'Safran'], ['Sumac', 'Sumach'], ['Za\'atar', 'Za\'atar'], ['Ras el hanout', 'Ras el Hanout'],
  ['Five spice', 'Fünf-Gewürze-Pulver'], ['Herbes de Provence', 'Kräuter der Provence'], ['Italian herbs', 'Italienische Kräuter'], ['Dried oregano', 'Getrockneter Oregano'], ['Dried thyme', 'Getrockneter Thymian'],
  ['Ground ginger', 'Ingwerpulver'], ['Garlic powder', 'Knoblauchpulver'], ['Onion powder', 'Zwiebelpulver'], ['Juniper berries', 'Wacholderbeeren'], ['Mace', 'Muskatblüte'],
  ['Asafoetida', 'Asafoetida'], ['Gingerbread spice', 'Lebkuchengewürz'], ['Mixed spice', null], [null, 'Spekulatiusgewürz'], ['Vanilla powder', 'Vanillepulver'],
  ['Stock powder', 'Gekörnte Brühe'],
  ['Seasoning salt', 'Würzsalz'], ['Maggi seasoning', 'Flüssigwürze'],
  // More frozen
  ['Frozen chips', 'Pommes frites'], ['Frozen vegetables', 'TK-Gemüse'], ['Frozen herbs', 'TK-Kräuter'], ['Frozen prawns', 'TK-Garnelen'], ['Frozen fish', 'TK-Fisch'],
  ['Frozen edamame', 'TK-Edamame'], ['Frozen mango', 'TK-Mango'], ['Frozen puff pastry', 'TK-Blätterteig'], ['Frozen dumplings', 'TK-Teigtaschen'], ['Ice cubes', 'Eiswürfel'],
  ['Sorbet', 'Sorbet'], ['Hash browns', 'Rösti'], ['Potato croquettes', 'Kroketten'],
  // More drinks
  ['Sparkling wine', 'Sekt'], ['Champagne', 'Champagner'], ['Prosecco', 'Prosecco'], ['Rosé', 'Roséwein'], ['Port', 'Portwein'],
  ['Sherry', 'Sherry'], ['Marsala', 'Marsala'], ['Vermouth', 'Wermut'], ['Rum', 'Rum'], ['Brandy', 'Weinbrand'],
  ['Cognac', 'Cognac'], ['Gin', 'Gin'], ['Vodka', 'Wodka'], ['Whisky', 'Whisky'], ['Amaretto', 'Amaretto'],
  ['Kirsch', 'Kirschwasser'], ['Liqueur', 'Likör'], ['Cider', 'Cider'], ['Alcohol-free beer', 'Alkoholfreies Bier'], ['Tonic water', 'Tonic Water'],
  ['Ginger beer', 'Ginger Beer'], ['Lemonade', 'Limonade'], ['Cola', 'Cola'], ['Iced tea', 'Eistee'], ['Elderflower cordial', 'Holunderblütensirup'],
  ['Cordial', 'Sirup'], ['Grape juice', 'Traubensaft'], ['Tomato juice', 'Tomatensaft'], ['Coconut water', 'Kokoswasser'], ['Still water', 'Stilles Wasser'],
  ['Green tea', 'Grüner Tee'], ['Herbal tea', 'Kräutertee'], ['Peppermint tea', 'Pfefferminztee'], ['Chamomile tea', 'Kamillentee'], ['Rooibos', 'Rooibostee'],
  ['Matcha', 'Matcha'], ['Ground coffee', 'Gemahlener Kaffee'], ['Instant coffee', 'Instantkaffee'], ['Coffee capsules', 'Kaffeekapseln'], ['Decaf coffee', 'Entkoffeinierter Kaffee'],
  ['Hot chocolate', 'Trinkschokolade'], ['Oat drink barista', 'Barista-Haferdrink'],
  ...householdRest,
  // The plain words, for when the kind doesn't matter ("cheese", not which one)
  ['Cheese', 'Käse'], ['Meat', 'Fleisch'], ['Fish', 'Fisch'], ['Cold cuts', 'Wurst'], ['Juice', 'Saft'], ['Wine', 'Wein'],
  ['Fruit', 'Obst'], ['Vegetables', 'Gemüse'], ['Salad', 'Salat'], ['Beef', 'Rindfleisch'], ['Nuts', 'Nüsse'],
  ['Cereal', 'Frühstücksflocken'], ['Oil', 'Öl'], ['Herbs', 'Kräuter'], ['Spices', 'Gewürze'], ['Wraps', 'Wraps'],
  ['Stock', 'Brühe'], ['Beans', 'Bohnen'], ['Pepper', 'Pfeffer'],
  // Less common: rare in the German-speaking shops and in at least one English-speaking one, so after the words that
  // start the same way
  ['Samphire', 'Queller'], ['Turnip greens', 'Stielmus'], ['Dandelion greens', 'Löwenzahn'], ['Taro', 'Taro'], ['Lotus root', 'Lotuswurzel'],
  ['Morels', 'Morcheln'], ['Truffle', 'Trüffel'], ['Clotted cream', 'Clotted Cream'], ['Mint sauce', 'Minzsauce'], ['Golden syrup', 'Zuckerrübensirup'],
  ['Rice syrup', 'Reissirup'], ['Date syrup', 'Dattelsirup'], ['Shiso', 'Shiso'], ['Guanciale', 'Guanciale'], ['Wild boar', 'Wildschwein'],
  ['Caviar', 'Kaviar'],
  ...brands,
];

export const groceryDictionary: DictionaryEntry[] = entries.map(([en, de]) => ({ en, de }));

// Other names for the same thing (regional or British and American), by the entry's name in that language: typing any
// of them suggests the entry under its own name
const otherNames: Record<'en' | 'de', Record<string, string[]>> = {
  en: {
    Courgettes: ['zucchini'], Aubergine: ['eggplant'], Coriander: ['cilantro'], Rocket: ['arugula'],
    Peppers: ['bell peppers'], 'Spring onions': ['scallions', 'green onions'], Chillies: ['chili peppers', 'chiles'],
    Beetroot: ['beets'], Sweetcorn: ['corn'], 'Beef mince': ['ground beef'], Mince: ['ground meat'], Prawns: ['shrimp'],
    Cornflour: ['cornstarch'], 'Icing sugar': ['powdered sugar'], Crisps: ['chips', 'potato chips'],
    Biscuits: ['cookies'], 'Tinned tomatoes': ['canned tomatoes'], Cream: ['heavy cream', 'double cream'],
    'Pitta bread': ['pita'], 'Chicken stock': ['chicken broth'], 'Vegetable stock': ['vegetable broth'],
    'Rapeseed oil': ['canola oil'], Yoghurt: ['yogurt'], 'Greek yoghurt': ['Greek yogurt'],
    'Baking paper': ['parchment paper'], 'Aluminium foil': ['tin foil', 'aluminum foil'],
    'Cling film': ['plastic wrap'], 'Kitchen roll': ['paper towels'],
    'Bin bags': ['trash bags', 'bin liners', 'garbage bags'], 'Washing-up liquid': ['dish soap'],
    'Cotton buds': ['cotton swabs'], 'Cotton pads': ['cotton rounds'], Nappies: ['diapers'], Plasters: ['bandages'],
    'Sun cream': ['sunscreen'], Sweets: ['candy'], 'Clothes pegs': ['clothespins'],
    'Hand sanitiser': ['hand sanitizer'], 'Washing-up brush': ['dish brush'], 'Sticky tape': ['tape'],
    'Kitchen string': ['twine'], 'Potting soil': ['potting mix', 'compost'], Dishcloths: ['dish towels'],
    'Tinned soup': ['canned soup'], 'Ice lollies': ['ice pops'], 'Roasting joint': ['pot roast', 'beef joint'],
    'Stewing beef': ['stew beef'], 'Ground turkey': ['turkey mince'], 'Imitation crab': ['crab sticks'],
    'Long-life milk': ['UHT milk'], 'Skimmed milk': ['skim milk'], 'Semi-skimmed milk': ['2% milk', 'low-fat milk'],
    'Chocolate milk': ['milkshake', 'flavoured milk'], 'Fruit yoghurt': ['fruit yogurt'],
    'Dessert pots': ['pudding cups'], Doughnuts: ['donuts'], Icing: ['frosting'],
    'Tinned fruit': ['canned fruit', 'fruit cups'], 'Tinned vegetables': ['canned vegetables'],
    'Pasta sauce': ['marinara'], Chutney: ['pickle'], 'Vegetable fat': ['shortening'], 'Fruit gums': ['fruit snacks'],
    'Soft drinks': ['soda', 'fizzy drinks'], 'Flavoured water': ['flavored water'], 'Iced coffee': ['cold brew'],
    'Disinfecting wipes': ['antibacterial wipes'], 'Drain cleaner': ['drain unblocker'],
    'Colour detergent': ['color detergent'], 'Wax paper': ['greaseproof paper'], 'Nappy cream': ['diaper cream'],
    'Indigestion tablets': ['antacids'], Swede: ['rutabaga'], 'Tenderstem broccoli': ['broccolini'], Daikon: ['mooli'],
    'Coca-Cola': ['Coke'], 'Lay\'s': ['Lays'], 'Reese\'s': ['Reeses'],
    'Toilet paper': ['toilet roll', 'loo roll', 'toilet tissue'],
    'Laundry detergent': ['washing liquid', 'washing powder', 'laundry pods'],
    'Fabric softener': ['fabric conditioner'], 'Sanitary pads': ['sanitary towels', 'pads'],
    'Coffee capsules': ['coffee pods'], Tea: ['tea bags'], Hummus: ['houmous'], Cordial: ['squash', 'drink mix'],
    Mandarins: ['satsumas', 'easy peelers', 'tangerines'], 'Baking soda': ['bicarbonate of soda'],
    Vitamins: ['multivitamins'], 'Hand soap': ['liquid soap'],
    Painkillers: ['paracetamol', 'ibuprofen', 'acetaminophen', 'pain relievers'], Flour: ['all-purpose flour'],
    'Self-raising flour': ['self-rising flour'], 'Wholemeal bread': ['whole wheat bread', 'wheat bread'],
    Toast: ['sandwich bread', 'white bread'], Chickpeas: ['garbanzo beans'], 'Butter beans': ['lima beans'],
    'White beans': ['navy beans', 'cannellini'], 'Broad beans': ['fava beans'], Mangetout: ['snow peas'],
    'Chinese cabbage': ['napa cabbage'], Celeriac: ['celery root'],
    'Mixed salad': ['salad mix', 'spring mix', 'bagged salad'], 'Grated cheese': ['shredded cheese'],
    Emmental: ['Swiss cheese'], 'Cheese slices': ['American cheese', 'sliced cheese'],
    'Single cream': ['half-and-half'], 'Pork mince': ['ground pork'], 'Lamb mince': ['ground lamb'],
    'Beef fillet': ['beef tenderloin'], 'Pork shoulder': ['pork butt'], Frankfurters: ['hot dogs', 'wieners'],
    'Liver sausage': ['liverwurst'], 'Cold cuts': ['lunch meat', 'deli meat'], 'Fish fingers': ['fish sticks'],
    'Frozen chips': ['french fries', 'fries'], 'Chocolate bars': ['candy bars'], Liquorice: ['licorice'],
    'Cereal bars': ['granola bars'], 'Porridge oats': ['oatmeal', 'rolled oats'], 'Filo pastry': ['phyllo dough'],
    'Shortcrust pastry': ['pie crust'], 'Burger buns': ['hamburger buns'], 'Stock cubes': ['bouillon cubes'],
    'Chilli flakes': ['red pepper flakes'], 'Italian herbs': ['Italian seasoning'], Whisky: ['whiskey', 'bourbon'],
    'Alcohol-free beer': ['non-alcoholic beer'], 'Sparkling water': ['seltzer', 'club soda', 'soda water'],
    'Still water': ['bottled water'], 'Hot chocolate': ['hot cocoa'], 'Dishwasher tablets': ['dishwasher pods'],
    Tissues: ['facial tissue'], Scourers: ['scouring pads', 'steel wool'], 'Glass cleaner': ['window cleaner'],
    'Cable ties': ['zip ties'], 'Shower gel': ['body wash'], 'Shaving foam': ['shaving cream'],
    'Cat litter': ['kitty litter'], 'Ice cubes': ['bagged ice'], 'Light bulbs': ['LED bulbs'], Pickles: ['gherkins'],
  },
  de: {
    Karotten: ['Möhren', 'Mohrrüben', 'Gelbe Rüben', 'Rüebli'], Kartoffeln: ['Erdäpfel'], Tomaten: ['Paradeiser'],
    Blumenkohl: ['Karfiol'], Quark: ['Topfen'], Sahne: ['Schlagobers', 'Obers', 'Rahm'], Schlagsahne: ['Schlagobers'],
    'Saure Sahne': ['Sauerrahm'], Aprikosen: ['Marillen'], Pflaumen: ['Zwetschgen', 'Zwetschken'],
    Brötchen: ['Semmeln', 'Schrippen', 'Wecken'], Hackfleisch: ['Faschiertes', 'Gehacktes', 'Hack'],
    Rinderhack: ['Rinderfaschiertes'], Semmelbrösel: ['Brösel', 'Paniermehl'], Puderzucker: ['Staubzucker'],
    'Grüne Bohnen': ['Fisolen'], 'Rote Bete': ['Rote Rüben', 'Randen'], Aubergine: ['Melanzani'],
    Heidelbeeren: ['Blaubeeren', 'Schwarzbeeren'], Kirschtomaten: ['Cherrytomaten'],
    Frühlingszwiebeln: ['Lauchzwiebeln'], Pute: ['Truthahn'],
    Hähnchenbrust: ['Hühnerbrust', 'Hühnerfilet', 'Pouletbrust'], Hähnchenschenkel: ['Hühnerkeulen'],
    Rosenkohl: ['Kohlsprossen'], Weißkohl: ['Weißkraut', 'Kraut'], Rotkohl: ['Rotkraut', 'Blaukraut'],
    Würstchen: ['Würstel'], Feldsalat: ['Vogerlsalat', 'Rapunzel', 'Nüsslisalat'], Kopfsalat: ['Häuptelsalat'],
    Staudensellerie: ['Stangensellerie'], Hefe: ['Germ'], Trockenhefe: ['Trockengerm'],
    Champignons: ['Pilze', 'Schwammerl'], Garnelen: ['Shrimps', 'Crevetten'], Marmelade: ['Konfitüre'],
    Speisestärke: ['Maisstärke'], Sprudelwasser: ['Mineralwasser'], Toilettenpapier: ['Klopapier'],
    Küchenrolle: ['Küchenpapier'], Wattestäbchen: ['Ohrenstäbchen'], Kugelschreiber: ['Kuli'],
    Briefumschläge: ['Kuverts'], Tütensuppe: ['Suppenpulver'], Braten: ['Schweinebraten'],
    Gulaschfleisch: ['Rindsgulasch'], Schweineschnitzel: ['Schweinsschnitzel'], Kassler: ['Selchfleisch', 'Geselchtes'],
    Fleischwurst: ['Lyoner'], Kochschinken: ['Gekochter Schinken'], 'H-Milch': ['Haltbarmilch'], Kakao: ['Schokomilch'],
    Säuglingsmilch: ['Babymilch'], Hefezopf: ['Striezel'], Kloßteig: ['Knödelteig'], Wackelpudding: ['Götterspeise'],
    Pralinen: ['Bonbonniere'], Fruchtgummi: ['Weingummi'], Helles: ['Lagerbier'], Weizenbier: ['Weißbier'],
    Radler: ['Alsterwasser'], Gesichtscreme: ['Tagescreme'], 'Weißer Rettich': ['Daikon-Rettich'], Tee: ['Teebeutel'],
    Wurst: ['Aufschnitt'], 'Frankfurter Würstchen': ['Wiener Würstchen'],
    Taschentücher: ['Kosmetiktücher', 'Nastücher'], Glühbirnen: ['LED-Lampen'], Meerrettich: ['Kren'],
    Johannisbeeren: ['Ribisel'], Sauerkirschen: ['Weichseln'], Mais: ['Kukuruz'], Dill: ['Dille'],
    Pfifferlinge: ['Eierschwammerl'], Frühkartoffeln: ['Heurige'], Blutwurst: ['Blunze'],
    Croissants: ['Kipferl', 'Gipfeli'], Rosinen: ['Weinbeeren'], Zucker: ['Kristallzucker'], Nudeln: ['Teigwaren'],
    Hähnchen: ['Brathuhn', 'Hendl', 'Poulet'], Schweinefilet: ['Schweinslungenbraten'], Spültücher: ['Schwammtuch'],
    Essiggurken: ['Gurkerl', 'Delikatessgurken'], Holunderblütensirup: ['Hollersirup'], Zucchini: ['Zucchetti'],
    Walnüsse: ['Baumnüsse'], Eis: ['Glace'], Kekse: ['Guetzli', 'Plätzchen'], Thunfisch: ['Thon'], Müsli: ['Müesli'],
    Teelichter: ['Rechaudkerzen'], Müllbeutel: ['Kehrichtsäcke', 'Mistsackerl'], Lauch: ['Porree'],
  },
};

/** A thing in the dictionary with its other names, for the suggestions. */
export type DictionaryWord = { name: string; also: string[] };

/** The dictionary in one language, each name with its other names. */
export const dictionaryIn = (language: 'en' | 'de') => words(groceryDictionary, language);

const notFood = new Set([...household, ...householdMore, ...householdRest, ...brands].map(([en, de]) => `${en}|${de}`));

/** Only what one cooks with or eats and drinks, for Just cook. */
export const foodIn = (language: 'en' | 'de') => words(groceryDictionary.filter(({ en, de }) => !notFood.has(`${en}|${de}`)), language);

function words(entries: DictionaryEntry[], language: 'en' | 'de'): DictionaryWord[] {
  return entries.flatMap((entry) => {
    const name = entry[language];
    return name === null ? [] : [{ name, also: otherNames[language][name] ?? [] }];
  });
}

/** What is bought most often, offered while nothing is typed and there are few things bought before. */
export const groceryStaples: { en: string; de: string }[] = [
  ['Milk', 'Milch'], ['Bread', 'Brot'], ['Eggs', 'Eier'], ['Butter', 'Butter'], ['Bananas', 'Bananen'],
  ['Tomatoes', 'Tomaten'], ['Onions', 'Zwiebeln'], ['Apples', 'Äpfel'],
].map(([en, de]) => ({ en, de }));
