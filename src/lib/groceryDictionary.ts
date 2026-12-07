// Common groceries in both app languages, for the suggestions while adding to the grocery list (`grocerySuggestions` in
// `groceries.ts`), so they help from the first day, before there is a history of things bought. Names as they would be
// written on a list: plural where one buys several.

/** One thing to buy, in English and German. */
export type DictionaryEntry = { en: string; de: string };

const entries: [en: string, de: string][] = [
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
  // Household
  ['Aluminium foil', 'Alufolie'], ['Baking paper', 'Backpapier'], ['Bin bags', 'Müllbeutel'], ['Cling film', 'Frischhaltefolie'], ['Dishwasher tablets', 'Spülmaschinentabs'],
  ['Kitchen roll', 'Küchenrolle'], ['Laundry detergent', 'Waschmittel'], ['Napkins', 'Servietten'], ['Shampoo', 'Shampoo'], ['Soap', 'Seife'],
  ['Sponges', 'Schwämme'], ['Tissues', 'Taschentücher'], ['Toilet paper', 'Toilettenpapier'], ['Toothpaste', 'Zahnpasta'], ['Washing-up liquid', 'Spülmittel'],
];

export const groceryDictionary: DictionaryEntry[] = entries.map(([en, de]) => ({ en, de }));

/** What is bought most often, offered while nothing is typed and there are few things bought before. */
export const groceryStaples: DictionaryEntry[] = [
  ['Milk', 'Milch'], ['Bread', 'Brot'], ['Eggs', 'Eier'], ['Butter', 'Butter'], ['Bananas', 'Bananen'],
  ['Tomatoes', 'Tomaten'], ['Onions', 'Zwiebeln'], ['Apples', 'Äpfel'],
].map(([en, de]) => ({ en, de }));
