# Design brief

The interface is built to this brief and to the reference boards in `refs/` (C1 to C4).
Later changes edit this file first.

**Who it is for.** A customer of a premium wellness brand, most often on a phone, who has
never seen the product. The page is customer-facing: it has to say what this is, what the
quiz does, what comes out of it and why that helps, in that order, without making the
visitor work for it.

**The one job.** Get the visitor into the quiz. The quiz and the plan it produces are the
product being shown; everything on the landing page points at them.

**Character.** Light, airy, calm. One idea per section. Nothing fights for attention.

**Palette.** Carl's brand colours, which override the earlier ones. Elite Blue `#0251B0`
for the brand shape (the disc behind a cutout), the "what you get" panel, the closing band,
links and progress. Volt Lime `#D1FF42` is the one accent and it is a fill only: the primary
pill ("Take the quiz", "Start this plan", "Mark it done") with ink text on it, the progress
ring and the tick on the ink ground, and a 3px edge on a notice. Lime is never text and
never carries white text. Light blue-grey `#C7D1DD` is the tinted ground and the large soft
surfaces (the hero, the plan cards, the quiz photo frame), with two lighter steps `#E3E8EE`
and `#EEF1F5` for tracks and card fills; white is the page and the cards that sit on the
tint. Ink `#04214A`, a deep shade of the blue, is the text and the dark grounds (the
announcement, the range band, the guide's side card, the footer). Secondary text `#45566E`.
Measured contrast: white on blue 7.5, ink on lime 13.7, ink on tint 10.3, blue on tint 4.8.
No gradients, no glows; shadows are the soft contact shadow under a product cutout and a soft one under the small floating pieces.

**Type.** Outfit for headings and controls, weight 300 to 400, large, tight, sentence case.
Hanken Grotesk for reading at 17 to 18px. IBM Plex Mono for clock times and the few small
labels (uppercase, at most one per section). No serif, no heavy weights.

**Shapes.** Buttons are pills. Cards have a 16px radius, inputs and answer bars 12px.
Photographs are never set in a square grid: three of them overlap at three sizes in one
collage, and each range slide carries one small rounded photo of the product in use. A
product is always a cutout sitting straight on the page or on a flat blue shape, never a
photo in a box. The five products share one shelf: each cutout has its own scale, so the
two tins look the same real size and the notebook, the kit and the box look right beside
them. Small white pieces (an answer, a plan line, a night count, a fact) float near the
products; they are the one place a soft shadow is used besides the contact shadow.

**Motion.** Components move, not film. The floating pieces drift on one shared loop, each
with its own length, travel and tilt, a few pixels at most; in the hero they arrive in
sequence in about a second and shift slightly against a desktop pointer. Off screen the
loops pause. "See what you get" moves on by itself every five seconds and the range
every two and a half, only while on screen; both hold on hover or focus and rest eight
seconds after a manual move. Slides cross-slide in
350ms. Buttons step on hover and press; cards lift 2px. Questions slide a few pixels in
the direction you move. The tick draws; the progress ring fills. Transforms and opacity
only, no animation library, and all of it is off with reduced motion.

**The landing page, in order.**
1. Announcement and nav (How it works, The range, Plans).
2. Hero: "What is keeping you up?", one sentence, the one button, "Take the quiz". One
   product, the Evening Blend tin, on the blue disc with a dotted ring; around it float four
   answers (the quiz's own labels), two plan lines and a lime moon. Answers in, plan out.
3. How the quiz works: three steps.
4. See what you get: one tinted panel in the hero's language. A phone stands in front of
   the blue disc and shows a small copy of the guide screen for one of four made-up
   customers; at its left their own sentence in a speech bubble over the list of problems
   (the control); at its right their match: the products on one shelf, the plan and its
   price, and the button.
5. Whatever keeps you up, there is a step for it: a collage of three photographs and six
   cards, each naming one thing that keeps people up and the approved step that answers it.
6. The range your plan can draw on: one product per slide, edge to edge. The cutout large
   on the blue field, what it is, where it sits in a plan, which answers pick it, a photo of
   it in use, and its price on one line.
7. Plans: three cards whose rows line up. A picture of what is in the plan, who it suits,
   the price, the price per night, what you get, the saving. A plan is pushed forward only
   when the rules pick it most often over the 20 test customers; a tie pushes none.
8. No two plans alike: three measured figures, read from the test's result file.
9. Questions.
10. Closing band: the headline and the button in the middle, the five products drifting
    around them. Then the footer: the wordmark large, four columns of links, and the two
    lines that say what this site is.

**The quiz.** One question per screen and nothing else on it. The question is large at the
left with its number ("03") huge and pale behind it; the answers are at the right as white
tiles with a clear selected state; one white bar at the foot holds Back, the ten-part
progress and Continue. Enter moves on. A short line uses the first name on four screens.
What is still missing shows above the answer, so a phone keyboard cannot cover it. On a
phone the question and the answers stack. The three safety questions are calm rows with a
small No and Yes, and say that a yes makes the plan more careful. The waiting screen is
blue: "One moment", the tin large, the real seconds counted behind it, and one line of what
is being done.

**The guide.** One scroll in three numbered parts, one idea per screen. 01 Your match: the
lead product very large on blue with its first word huge behind it, one reason, the price
and one button; then the other picks as large picture cards. A slim bar names the three
parts, shows which is on screen and follows the page. 02 Tonight: the night buttons at the
left, the open night's steps at the right (time, step, how, a round Done control, the Why
behind "Why this"). 03 Your box, on ink: what is in the box, the total, "Start this plan".
The same first-screen look (blue, large light headline, a huge pale word behind the
product) opens the landing page, the waiting screen and the guide.

**Recommendations and plans.** Step 9 is code, not a model. A product is recommended only
when one of its steps is in this customer's plan or one of their answers points to it, and
the reason shown is that answer. The plan follows from the same result. Prices and plans are
made up with the brand; every saving on screen is worked out from the catalogue. "Start
this plan" opens /checkout, which is an order summary and a statement that this is a demo:
no email, no address, no card, no pretend confirmation.

**Honesty.** No invented ingredients, benefits, reviews, ratings, press logos or customer
counts. Prices and plans are catalogue facts of a made-up brand, and the site says so. Nothing claims to cure, treat or prevent anything, or to improve sleep.
The lines about who it is for describe evenings; they promise no result. The people in the
photographs are never called customers. The footer and the last question say the brand is
made up, that the prices are made up too, and that the pictures were made with an image
model. Nothing is sold and no payment is taken.
