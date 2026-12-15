import { createSections } from "./placementContent";

export const sections = createSections({
    title: "Bicycle sharing in Alderford",
    passage: [
      "When the town of Alderford introduced a bicycle-sharing scheme, planners expected commuters to be its main users. The first six months told a different story. Most journeys took place at weekends, and stations near the river were busier than those near the railway station. Interviews suggested that many residents saw the bicycles as a way to explore the town, while commuters worried that they might not find a bicycle when they needed one.",
      "In response, the town began moving bicycles to transport hubs before the morning rush. It also added a feature showing how many bicycles were available at each station. Weekday journeys rose in the following months. However, the changes took effect just as the weather improved and a new cycle lane opened. The researchers therefore warned against attributing the increase to any single change.",
      "The evaluation also highlighted a limitation in the data. The scheme counted every trip, but it did not record how riders would otherwise have travelled. A trip that replaces a car journey has a different effect on traffic from one that replaces walking. The council now plans to ask a sample of riders about their previous travel habits before deciding whether the scheme should expand.",
    ],
    questions: [
      ["Who did planners originally expect to use the scheme most?", ["Visitors", "Commuters", "Schoolchildren", "Weekend cyclists"], 1],
      ["What discouraged some commuters?", ["A lack of cycle lanes by the river", "The cost of a journey", "Uncertainty about bicycle availability", "The location of weekend events"], 2],
      ["What did the new feature tell riders?", ["How many bicycles were at each station", "How busy the roads were", "How much rain to expect", "Which route was shortest"], 0],
      ["Why were the researchers cautious about the rise in weekday journeys?", ["The total was never measured.", "Weekend journeys had stopped.", "The stations were closed in the mornings.", "Several changes coincided with the rise."], 3],
      ["Which information was missing from the trip totals?", ["The number of stations", "How riders would have travelled otherwise", "The time of each rush hour", "The location of the new cycle lane"], 1],
      ["What is the main purpose of the final paragraph?", ["To announce that the scheme will expand", "To explain how the bicycles are maintained", "To show why the council needs more information", "To compare the cost of two transport systems"], 2],
    ],
});
