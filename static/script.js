"use strict";


/* =========================
   USTAWIENIA
========================= */

const STORAGE_KEY_PREFIX = "justPackItItemsV7-";
function getStorageKey(hospitalName) {
    return (
        STORAGE_KEY_PREFIX +
        encodeURIComponent(
            hospitalName || "Szpital Ujastek"
        )
    );
}
const PROFILE_STORAGE_KEY = "justPackItProfileV1";
// =========================
// WŁASNE CHECKLISTY
// =========================

// Osobny zapis własnych list
const CUSTOM_LIST_STORAGE_KEY = "justPackItCustomListsV1";

// =========================
// DANE WŁASNEJ LISTY
// =========================

function loadCustomList() {
    const savedData = localStorage.getItem(
        CUSTOM_LIST_STORAGE_KEY
    );

    if (!savedData) {
        return {
            categories: []
        };
    }

    try {
        const parsedData = JSON.parse(savedData);

        if (
            parsedData &&
            Array.isArray(parsedData.categories)
        ) {
            return parsedData;
        }
    } catch (error) {
        console.error(
            "Nie udało się odczytać własnej listy:",
            error
        );
    }

    return {
        categories: []
    };
}

let customListData = loadCustomList();

function saveCustomList() {
    localStorage.setItem(
        CUSTOM_LIST_STORAGE_KEY,
        JSON.stringify(customListData)
    );
}
async function exportNativePDF(
    categories = customListData.categories,
    subtitle = "Moja własna lista wyprawkowa"
) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Wczytanie czcionki z polskimi znakami
    const response = await fetch("static/fonts/Roboto-Regular.ttf");

    if (!response.ok) {
        throw new Error("Nie udało się wczytać czcionki.");
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let binary = "";

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    doc.addFileToVFS("Roboto-Regular.ttf", btoa(binary));
    doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
    doc.setFont("Roboto");

    let y = 20;

    doc.setFontSize(20);
    doc.setTextColor(96, 121, 101);
    doc.text("Just Pack It", 15, y);

    y += 10;

    doc.setFontSize(14);
    doc.text(subtitle, 15, y);

    y += 15;

    function ensureSpace(height) {
        if (y + height > 280) {
            doc.addPage();
            y = 20;
        }
    }

    categories.forEach(function (category)  {
        ensureSpace(20);

        doc.setFontSize(14);
        doc.setTextColor(96, 121, 101);
        doc.text(category.name, 15, y);

        y += 10;

        doc.setFontSize(11);
        doc.setTextColor(51, 51, 51);

        (category.items || []).forEach(function (item) {
            const lines = doc.splitTextToSize(item.name, 170);

            ensureSpace(lines.length * 5 + 4);

            doc.rect(15, y - 3, 3.5, 3.5);

            if (item.checked) {
                doc.line(15.5, y - 1.5, 16.5, y);
                doc.line(16.5, y, 18, y - 2.5);
            }

            doc.text(lines, 22, y);

            y += lines.length * 5 + 4;
        });

        y += 8;
    });

    const base64 = doc.output("datauristring").split(",")[1];

    const { Filesystem, Share } = window.Capacitor.Plugins;

    const file = await Filesystem.writeFile({
        path: "Just-Pack-It-lista.pdf",
        data: base64,
        directory: "CACHE"
    });

    await Share.share({
        title: "Moja lista — Just Pack It",
        files: [file.uri],
        dialogTitle: "Udostępnij listę wyprawkową"
    });
}
// =========================
// EKSPORT WŁASNEJ LISTY DO PDF
// =========================

document.addEventListener("DOMContentLoaded", function () {
    const customPrintButton =
        document.getElementById("custom-print-btn");

    if (!customPrintButton) {
        return;
    }

    customPrintButton.addEventListener("click", async function () {

    if (window.Capacitor?.getPlatform() === "ios") {
        try {
            await exportNativePDF();
        } catch (error) {
            console.error("Błąd eksportu PDF:", error);
            alert("Nie udało się zapisać PDF. Spróbuj ponownie.");
        }

        return;
    }
        const escapeHtml = function (value) {
            return String(value).replace(/[&<>"']/g, function (char) {
                return {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                }[char];
            });
        };

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("Zezwól na otwieranie nowych okien, aby zapisać PDF.");
            return;
        }

        let content = "<h1>Moja własna lista — Just Pack It</h1>";

        customListData.categories.forEach(function (category) {
            content += "<h2>" + escapeHtml(category.name) + "</h2>";

            (category.items || []).forEach(function (item) {
                content +=
                    "<p>" +
                    (item.checked ? "☑" : "☐") +
                    " " +
                    escapeHtml(item.name) +
                    "</p>";
            });
        });

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="pl">
            <head>
                <meta charset="UTF-8">
                <title>Moja lista — Just Pack It</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 30px;
                        color: #333;
                    }

                    h1 {
                        color: #607965;
                    }

                    h2 {
                        margin-top: 25px;
                        color: #607965;
                        border-bottom: 1px solid #ddd;
                        padding-bottom: 8px;
                    }

                    p {
                        font-size: 15px;
                        margin: 10px 0;
                    }
                </style>
            </head>
            <body>
                ${content}
            </body>
            </html>
        `);

        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
    });
});
// =========================
// POSTĘP WŁASNEJ LISTY
// =========================

function renderCustomProgress() {
    const allItems = customListData.categories.flatMap(
        function (category) {
            return category.items || [];
        }
    );

    const total = allItems.length;

    const checked = allItems.filter(function (item) {
        return item.checked === true;
    }).length;

    const percent = total > 0
        ? Math.round((checked / total) * 100)
        : 0;

    const description = document.getElementById(
        "custom-progress-description"
    );

    const percentLabel = document.getElementById(
        "custom-progress-percent"
    );

    const progressFill = document.getElementById(
        "custom-progress-fill"
    );

    const progressBar = document.getElementById(
        "custom-progress-bar"
    );

    if (description) {
        description.textContent =
            checked + " z " + total + " rzeczy przygotowanych";
    }

    if (percentLabel) {
        percentLabel.textContent = percent + "%";
    }

    if (progressFill) {
        progressFill.style.width = percent + "%";
    }

    if (progressBar) {
        progressBar.setAttribute(
            "aria-valuenow",
            String(percent)
        );
    }
}
// =========================
// WYŚWIETLANIE WŁASNYCH KATEGORII
// =========================

function renderCustomCategories() {
    const container = document.getElementById(
        "custom-categories-container"
    );

    if (!container) {
        return;
    }

    container.innerHTML = "";
    renderCustomProgress();

    customListData.categories.forEach(function (category) {
        const categoryCard = document.createElement("div");
        categoryCard.className = "custom-category-card";

        const categoryTitle = document.createElement("h3");
        categoryTitle.textContent = "🌿 " + category.name;

        categoryCard.appendChild(categoryTitle);
        // =========================
        // USUWANIE WŁASNEJ KATEGORII
        // =========================

        const deleteCategoryButton = document.createElement("button");
        deleteCategoryButton.type = "button";
        deleteCategoryButton.className = "delete-category-btn";
        deleteCategoryButton.textContent = "🗑️ Usuń kategorię";

        deleteCategoryButton.addEventListener("click", function () {
            const confirmed = confirm(
                'Czy na pewno chcesz usunąć kategorię "' +
                category.name +
                '" wraz ze wszystkimi przedmiotami?'
            );

            if (!confirmed) {
                return;
            }

            customListData.categories = customListData.categories.filter(
                function (savedCategory) {
                    return savedCategory.id !== category.id;
                }
            );

            saveCustomList();
            renderCustomCategories();
        });

        categoryCard.appendChild(deleteCategoryButton);

        // Formularz dodawania przedmiotów
        const itemForm = document.createElement("form");
        itemForm.className = "custom-item-form";

        const itemInput = document.createElement("input");
        itemInput.type = "text";
        itemInput.placeholder = "Wpisz nazwę przedmiotu...";
        itemInput.maxLength = 100;
        itemInput.required = true;

        const addButton = document.createElement("button");
        addButton.type = "submit";
        addButton.textContent = "+ Dodaj rzecz";

        itemForm.appendChild(itemInput);
        itemForm.appendChild(addButton);

        // Dodawanie przedmiotu do wybranej kategorii
        itemForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const itemName = itemInput.value.trim();

            if (!itemName) {
                return;
            }

            if (!Array.isArray(category.items)) {
                category.items = [];
            }

            category.items.push({
                id: crypto.randomUUID(),
                name: itemName,
                checked: false
            });

            saveCustomList();
            renderCustomCategories();
        });

        // Miejsce na przedmioty
        const itemsContainer = document.createElement("div");
        itemsContainer.className = "custom-items-container";

        // Wyświetlanie przedmiotów w kategorii
        (category.items || []).forEach(function (item) {
            const itemRow = document.createElement("div");
            itemRow.className = "item-row";

            if (item.checked) {
                itemRow.classList.add("checked");
            }

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = item.checked === true;

            checkbox.addEventListener("change", function () {
                item.checked = checkbox.checked;

                saveCustomList();
                renderCustomCategories();
            });

            const itemLabel = document.createElement("span");
            itemLabel.className = "item-name";
            itemLabel.textContent = item.name;

                    // Przycisk usuwania przedmiotu
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "❌";

        deleteButton.setAttribute(
            "aria-label",
            "Usuń " + item.name
        );

        deleteButton.addEventListener("click", function () {
            category.items = category.items.filter(function (savedItem) {
                return savedItem.id !== item.id;
            });

            saveCustomList();
            renderCustomCategories();
        });

        itemRow.appendChild(checkbox);
        itemRow.appendChild(itemLabel);
        itemRow.appendChild(deleteButton);

        itemsContainer.appendChild(itemRow);
        });

        categoryCard.appendChild(itemForm);
        categoryCard.appendChild(itemsContainer);

        container.appendChild(categoryCard);
    });
}

// =========================
// DODAWANIE WŁASNYCH KATEGORII
// =========================

document.addEventListener("DOMContentLoaded", function () {
    const customCategoryForm =
        document.getElementById("custom-category-form");

    const customCategoryInput =
        document.getElementById("custom-category-name");

    if (!customCategoryForm || !customCategoryInput) {
        return;
    }

    customCategoryForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const categoryName = customCategoryInput.value.trim();

        if (!categoryName) {
            return;
        }

        const categoryExists = customListData.categories.some(
            function (category) {
                return category.name.toLowerCase() ===
                    categoryName.toLowerCase();
            }
        );

        if (categoryExists) {
            alert("Taka kategoria już istnieje.");
            return;
        }

        customListData.categories.push({
            id: crypto.randomUUID(),
            name: categoryName,
            items: []
        });

        saveCustomList();

        renderCustomCategories();

        customCategoryInput.value = "";

        alert("Kategoria została dodana! 💚");
    });
});

// Zapamiętanie wybranego trybu
const LIST_MODE_STORAGE_KEY = "justPackItListModeV1";

// Domyślnie pokazujemy listę szpitalną
let currentListMode =
    localStorage.getItem(LIST_MODE_STORAGE_KEY) === "custom"
        ? "custom"
        : "hospital";

// =========================
// PRZEŁĄCZANIE NA WŁASNĄ LISTĘ
// =========================

document.addEventListener("DOMContentLoaded", function () {
    if (customModeButton) {
        customModeButton.addEventListener("click", function () {
            currentListMode = "custom";
            if (heroSubtitle) {
                heroSubtitle.textContent =
                    "Twoja własna lista do pakowania. " +
                    "Dodawaj kategorie, planuj przygotowania " +
                    "i odhaczaj wszystko w jednym miejscu! 💚";
            }

            localStorage.setItem(
                LIST_MODE_STORAGE_KEY,
                "custom"
            );

            // Ukrywamy dotychczasową listę szpitalną
            packingWizard.hidden = true;
            packingApp.hidden = true;

            // Pokazujemy własną checklistę
            const customListApp =
                document.getElementById("custom-list-app");

            if (customListApp) {
                customListApp.hidden = false;
            }
        });
    }
});

// =========================
// PRZEŁĄCZANIE NA LISTĘ SZPITALNĄ
// =========================

document.addEventListener("DOMContentLoaded", function () {
    const hospitalButton = document.getElementById("hospital-mode-btn");

    if (hospitalButton) {
        hospitalButton.addEventListener("click", function () {
            currentListMode = "hospital";
            // Przywracamy opis listy szpitalnej
        if (heroSubtitle) {
            if (!userProfile || userProfile.hospitalName === "Inny szpital") {
                heroSubtitle.textContent =
                    "Twoja interaktywna lista do pakowania";
            } else {
                heroSubtitle.textContent =
                    "Twoja interaktywna lista do pakowania " +
                    "opracowana na podstawie zaleceń " +
                    getHospitalNameInGenitive(userProfile.hospitalName);
            }
        }
            // Ukrywamy własną checklistę
            const customListApp = document.getElementById("custom-list-app");

            if (customListApp) {
                customListApp.hidden = true;
            }

            localStorage.setItem(
                LIST_MODE_STORAGE_KEY,
                "hospital"
            );

            if (userProfile) {
                showPackingApp();
            } else {
                showWizard();
            }
        });
    }
});

const hospitalLists =
    window.HOSPITAL_LISTS &&
    typeof window.HOSPITAL_LISTS === "object"
        ? window.HOSPITAL_LISTS
        : {};
const hospitalInfo =
    window.HOSPITAL_INFO &&
    typeof window.HOSPITAL_INFO === "object"
        ? window.HOSPITAL_INFO
        : {};
/* =========================
   LINKI AFILIACYJNE
========================= */

const AFFILIATE_PRODUCTS = [
    {
        // MAJTKI POPORODOWE / SIATECZKOWE
        keywords: [
            "majtki poporodowe",
            "majtki siateczkowe",
            "majtki siatkowe",
            "siateczkowe majtki",
            "siatkowe majtki",
            "majtki jednorazowe",
            "jednorazowe majtki",
            "majtki z siateczki",
            "majtki z siatki",
            "bielizna poporodowa",
            "jednorazowa bielizna",
            "majtki",
            "bielizna jednorazowa"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B05HebzE2"
    },

    {
        // PODKŁADY NA ŁÓŻKO / HIGIENICZNE
        keywords: [
            "podkłady higieniczne",
            "podkład higieniczny",
            "podkłady na łóżko",
            "podkład na łóżko",
            "podkłady ochronne na łóżko",
            "podkłady jednorazowe",
            "jednorazowe podkłady",
            "podkłady poporodowe seni",
            "podkłady poporodowe jednorazowe",
            "poporodowe podkłady jednorazowe",
            "jednorazowych podkładów"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B06fSb4x1"
    },

    {
        // PODPASKI / WKŁADY POPORODOWE
        keywords: [
            "podpaski poporodowe",
            "podpaska poporodowa",
            "podpaski bella",
            "podpaski higieniczne",
            "duże podpaski",
            "podpaski w rozmiarze maxi",
            "wkładki poporodowe",
            "wkładka poporodowa",
            "wkłady poporodowe",
            "wkład poporodowy",
            "chłonne podpaski poporodowe",
            "podpasek poporodowych"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0ePnj3z6"
    },

    {
        // CHUSTECZKI NAWILŻANE
        keywords: [
            "chusteczki nawilżane",
            "chusteczki nawilżające",
            "nawilżone chusteczki",
            "chusteczki wilgotne",
            "wilgotne chusteczki",
            "mokre chusteczki",
            "chusteczki pielęgnacyjne",
            "chusteczki do pielęgnacji",
            "jednorazowe chusteczki pielęgnacyjne"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B06U2UFTx"
    },

    {
        // PIELUCHY JEDNORAZOWE
        keywords: [
            "pieluchy jednorazowe",
            "pieluszki jednorazowe",
            "paczka pieluch jednorazowych",
            "pampersy",
            "pampersów",
            "pampers do",
            "pampers,",
            "pieluszek jednorazowych",
            "jednorazowych pieluch"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B06X5fUuI"
    },
    {
    keywords: [
            "wkładki laktacyjne",
            "wkładki do biustonosza",
            "wkładki do stanika",
            "wkładki na mleko",
            "wkładki na pokarm",
            "wkładki do karmienia",
            "podkładki laktacyjne"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0cXQIdrb"
    },
    {
    keywords: [
            "koszula do karmienia",
            "koszula do karmienia piersią",
            "koszula porodowa",
            "koszula do porodu",
            "koszula nocna do karmienia",
            "koszula nocna",
            "koszula dla mamy",
            "koszula dla mamy karmiącej",
            "koszula z rozpięciem do karmienia",
            "koszule do karmienia",
            "koszule porodowe",
            "koszula",
            "koszule"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0fe6e62v"
    },
    {
    keywords: [
            "biustonosz do karmienia",
            "biustonosz do karmienia piersią",
            "biustonosz laktacyjny",
            "stanik do karmienia",
            "stanik do karmienia piersią",
            "stanik laktacyjny",
            "biustonosze do karmienia",
            "biustonosz"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B07mijKy8"
    },
    {
    keywords: [
            "szlafrok",
            "szlafrok damski",
            "szlafrok dla mamy",
            "szlafrok do szpitala"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B01bWv1Xg"
    },
    {
    keywords: [
            "fotelik samochodowy",
            "fotelik dla noworodka",
            "fotelik do przewożenia",
            "fotelik samochodowy dla noworodka",
            "nosidełko samochodowe"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B03qbiHMy"
    },
    {
    keywords: [
            "linomag",
            "krem do pupy",
            "krem na odparzenia",
            "krem przeciw odparzeniom",
            "krem ochronny",
            "krem dla niemowląt",
            "krem dla noworodka",
            "krem lub maść do pupy"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B01ecu2r3"
    },
    {
    keywords: [
            "pieluszki tetrowe",
            "pieluchy tetrowe",
            "pieluszka tetrowa",
            "pielucha tetrowa",
            "pieluszki muślinowe",
            "pieluchy muślinowe",
            "pieluszka muślinowa",
            "pielucha muślinowa"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0eYwv9Ko"
    },
    {
    keywords: [
            "klapki pod prysznic",
            "klapki prysznicowe",
            "obuwie pod prysznic",
            "klapki do kąpieli"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B07hcKTbZ"
    },
    {
    keywords: [
            "gumka do włosów",
            "gumki do włosów",
            "gumka do włosow",
            "gumki do włosow"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0irNlVKx"
    },
    {
    keywords: [
            "ręcznik",
            "ręczniki",
            "ręcznik kąpielowy",
            "ręczniki kąpielowe"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B0a6JOgqQ"
    },
    {
    keywords: [
            "lanolina",
            "maść lanolinowa",
            "krem z lanoliną",
            "krem lanolinowy",
            "lanolina na brodawki",
            "maść pielęgnacyjna na brodawki – lanolina"
        ],
        label: "Zobacz przykładowy produkt",
        url: "https://link.amazon/B04qNfpt6"
    },
];
const PARTNER_PRODUCTS = [
    {
        keywords: [
            "ubranka na wyjście",
            "ubranko na wyjście",
            "ubrania na wyjście",
            "ubranie na wyjście",
            "ubranka dla dziecka na wyjście"
        ],
        label: "Zobacz LULO HANDMADE",
        url: "https://www.instagram.com/lulo_handmade_studio"
    }
];
function getPartnerProduct(itemName) {
    const normalizedName = normalizeAffiliateText(itemName);

    return PARTNER_PRODUCTS.find(function (product) {
        return product.keywords.some(function (keyword) {
            return normalizedName.includes(
                normalizeAffiliateText(keyword)
            );
        });
    });
}

function normalizeAffiliateText(text) {
    return String(text || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[–—-]/g, " ")
        .replace(/[()[\],.!?:;]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function getAffiliateProduct(itemName) {
    const normalizedName = normalizeAffiliateText(itemName);

    return AFFILIATE_PRODUCTS.find(function (product) {
        return product.keywords.some(function (keyword) {
            return normalizedName.includes(
                normalizeAffiliateText(keyword)
            );
        });
    });
}

function getAffiliateProduct(itemName) {
    const normalizedName = String(itemName || "").toLowerCase();

    return AFFILIATE_PRODUCTS.find(function (product) {
        return product.keywords.some(function (keyword) {
            return normalizedName.includes(keyword);
        });
    });
}

function getInitialItemsForHospital(hospitalName) {

    if (hospitalName === "Inny szpital") {
        return [];
    }

    const selectedList = hospitalLists[hospitalName];

    if (Array.isArray(selectedList)) {
        return selectedList;
    }

    if (Array.isArray(window.INITIAL_ITEMS)) {
        return window.INITIAL_ITEMS;
    }

    return [];
}


/* =========================
   ELEMENTY STRONY
========================= */

const addItemForm = document.getElementById("add-item-form");
const itemNameInput = document.getElementById("item-name");
const itemCategorySelect = document.getElementById("item-category");
const categoryButtons = document.querySelectorAll(".category-option");

const documentsList = document.getElementById("documents-list");
const motherList = document.getElementById("mother-list");
const babyList = document.getElementById("baby-list");
const fatherList = document.getElementById("father-list");
const cesareanList = document.getElementById("cesarean-list");
const cesareanSection = document.getElementById("cesarean-section");
const cesareanCategoryOption = document.getElementById("cesarean-category-option");
const heroSubtitle = document.getElementById("hero-subtitle");
// =========================
// WYBÓR RODZAJU LISTY
// =========================

const listModePicker = document.getElementById("list-mode-picker");

const hospitalModeButton = document.getElementById("hospital-mode-btn");

const customModeButton = document.getElementById("custom-mode-btn");

const progressDescription = document.getElementById(
    "progress-description"
);

const progressPercent = document.getElementById(
    "progress-percent"
);

const progressBar = document.getElementById(
    "progress-bar"
);

const progressBarFill = document.getElementById(
    "progress-bar-fill"
);

const progressComplete = document.getElementById(
    "progress-complete"
);

const confettiContainer = document.getElementById(
    "confetti-container"
);

const resetListButton = document.getElementById(
    "reset-list-btn"
);

const printListButton = document.getElementById(
    "print-list-btn"
);

const packingWizard = document.getElementById(
    "packing-wizard"
);

const wizardForm = document.getElementById(
    "wizard-form"
);

const dueDateInput = document.getElementById(
    "due-date"
);

const pregnancyCalculation = document.getElementById(
    "pregnancy-calculation"
);

const correctedWeekInput = document.getElementById(
    "corrected-week"
);

const correctedDayInput = document.getElementById(
    "corrected-day"
);

const savePregnancyCorrectionButton =
    document.getElementById(
        "save-pregnancy-correction"
    );

const removePregnancyCorrectionButton =
    document.getElementById(
        "remove-pregnancy-correction"
    );

const hospitalNameSelect = document.getElementById(
    "hospital-name"
);

const hospitalSearchInput =
    document.getElementById("hospital-search");

const packingApp = document.getElementById(
    "packing-app"
);

const profileSummaryMessage = document.getElementById(
    "profile-summary-message"
);
const midwifeTip = document.getElementById("midwife-tip");
const midwifeTipTitle = document.getElementById("midwife-tip-title");
const midwifeTipText = document.getElementById("midwife-tip-text");

const editProfileButton = document.getElementById(
    "edit-profile-btn"
);
const hospitalProvidedCard = document.getElementById("hospital-provided-card");

const hospitalProvidedList = document.getElementById("hospital-provided-list");

const hospitalFactsCard =
    document.getElementById("hospital-facts-card");

const hospitalFactsList =
    document.getElementById("hospital-facts-list");

const hospitalFactsSource =
    document.getElementById("hospital-facts-source");

const profilePregnancyWeek =
    document.getElementById(
        "profile-pregnancy-week"
    );

const profileDueDate =
    document.getElementById(
        "profile-due-date"
    );

const profileHospital =
    document.getElementById(
        "profile-hospital"
    );

const hospitalSourceNote =
    document.getElementById(
        "hospital-source-note"
    );

const pregnancyProgress =
    document.getElementById(
        "pregnancy-progress"
    );

const pregnancyProgressBar =
    document.getElementById(
        "pregnancy-progress-bar"
    );

const pregnancyProgressPercent =
    document.getElementById(
        "pregnancy-progress-percent"
    );

const pregnancyProgressText =
    document.getElementById(
        "pregnancy-progress-text"
    );
const otherHospitalNote =document.getElementById("other-hospital-note");

/* =========================
   WYSZUKIWANIE SZPITALA
========================= */

const originalHospitalOptions =
    hospitalNameSelect
        ? Array.from(hospitalNameSelect.options).map(function (option) {
            return {
                value: option.value,
                text: option.textContent,
                disabled: option.disabled
            };
        })
        : [];


function normalizeHospitalSearch(text) {
    return String(text || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}


function filterHospitals() {
    if (!hospitalNameSelect || !hospitalSearchInput) {
        return;
    }

    const searchValue =
        normalizeHospitalSearch(hospitalSearchInput.value);

    const previouslySelectedValue =
        hospitalNameSelect.value;

    hospitalNameSelect.innerHTML = "";

    originalHospitalOptions.forEach(function (hospital) {

        const normalizedText =
            normalizeHospitalSearch(hospital.text);

        const normalizedValue =
            normalizeHospitalSearch(hospital.value);

        const isPlaceholder =
            hospital.value === "";

        const isOtherHospital =
            hospital.value === "Inny szpital";

        const matchesSearch =
            searchValue === "" ||
            normalizedText.includes(searchValue) ||
            normalizedValue.includes(searchValue);

        if (
            isPlaceholder ||
            isOtherHospital ||
            matchesSearch
        ) {
            const option =
                document.createElement("option");

            option.value = hospital.value;
            option.textContent = hospital.text;
            option.disabled = hospital.disabled;

            hospitalNameSelect.appendChild(option);
        }
    });

    const selectedOptionStillExists =
        Array.from(hospitalNameSelect.options).some(
            function (option) {
                return option.value === previouslySelectedValue;
            }
        );

    if (selectedOptionStillExists) {
        hospitalNameSelect.value =
            previouslySelectedValue;
    }
}


if (hospitalSearchInput) {
    hospitalSearchInput.addEventListener(
        "input",
        filterHospitals
    );
}

// =============================
// OBLICZANIE TYGODNIA CIĄŻY
// =============================

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const FULL_PREGNANCY_DAYS = 280;

function parseLocalDate(dateString) {
    if (!dateString) {
        return null;
    }

    const [year, month, day] = dateString
        .split("-")
        .map(Number);

    return new Date(year, month - 1, day);
}

function getTodayAtMidnight() {
    const today = new Date();

    return new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );
}

function calculatePregnancyDay(dueDateString) {
    const dueDate = parseLocalDate(dueDateString);

    if (!dueDate) {
        return null;
    }

    const today = getTodayAtMidnight();

    const daysUntilDueDate = Math.round(
        (dueDate.getTime() - today.getTime()) / DAY_IN_MS
    );

    return FULL_PREGNANCY_DAYS - daysUntilDueDate;
}

function pregnancyDayToProgress(pregnancyDay) {
    if (pregnancyDay === null) {
        return null;
    }

    const safePregnancyDay = Math.max(
        0,
        Math.min(pregnancyDay, 42 * 7 + 6)
    );

    return {
        week: Math.floor(safePregnancyDay / 7),
        day: safePregnancyDay % 7
    };
}

function getCurrentPregnancyProgress() {
    if (!userProfile || !userProfile.dueDate) {
        return null;
    }

    const calculatedPregnancyDay =
        calculatePregnancyDay(userProfile.dueDate);

    if (calculatedPregnancyDay === null) {
        return null;
    }

    const adjustmentDays =
        Number(userProfile.pregnancyAdjustmentDays) || 0;

    return pregnancyDayToProgress(
        calculatedPregnancyDay + adjustmentDays
    );
}

function getDaysUntilDueDate() {
    if (!userProfile || !userProfile.dueDate) {
        return null;
    }

    const dueDate = parseLocalDate(userProfile.dueDate);
    const today = getTodayAtMidnight();

    return Math.round(
        (dueDate.getTime() - today.getTime()) / DAY_IN_MS
    );
}

function renderPregnancyCalculation() {
    if (!pregnancyCalculation) {
        return;
    }

    const progress = getCurrentPregnancyProgress();

    if (!progress) {
        pregnancyCalculation.hidden = true;
        pregnancyCalculation.textContent = "";
        return;
    }

    const daysUntilDueDate = getDaysUntilDueDate();

    pregnancyCalculation.hidden = false;

    let message =
        "Aktualnie: " +
        progress.week +
        " tyg. + " +
        progress.day +
        " dni.";

    if (daysUntilDueDate > 0) {
        message +=
            " Do planowanego terminu pozostało " +
            daysUntilDueDate +
            " dni.";
    } else if (daysUntilDueDate === 0) {
        message +=
            " Planowany termin porodu przypada dzisiaj.";
    } else if (daysUntilDueDate < 0) {
        message +=
            " Planowany termin minął " +
            Math.abs(daysUntilDueDate) +
            " dni temu.";
    }

    pregnancyCalculation.textContent = message;
}

/* =========================
   PROFIL I KREATOR LISTY
========================= */

function saveProfile(profileToSave) {
    localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify(profileToSave)
    );
}


function loadProfile() {
    const savedProfile = localStorage.getItem(
        PROFILE_STORAGE_KEY
    );

    if (!savedProfile) {
        return null;
    }

    try {
        const parsedProfile = JSON.parse(savedProfile);

        if (
            typeof parsedProfile !== "object" ||
            parsedProfile === null
        ) {
            return null;
        }

        return parsedProfile;
    } catch (error) {
        console.error(
            "Nie udało się odczytać profilu:",
            error
        );

        return null;
    }
}


let userProfile = loadProfile();

if (
    userProfile &&
    !userProfile.dueDate
) {
    userProfile = null;
}


function getDeliveryTypeLabel(deliveryType) {
    if (deliveryType === "naturalny") {
        return "poród naturalny";
    }

    if (deliveryType === "cesarskie-ciecie") {
        return "cesarskie cięcie";
    }

    return "rodzaj porodu jeszcze nieustalony";
}

function getHospitalNameInGenitive(hospitalName) {
    const hospitalNames = {
        "Szpital Ujastek":
            "Szpitala Ujastek",

        "Szpital Żeromski":
            "Szpitala Żeromskiego",

        "Szpital Siemiradzkiego":
            "Szpitala Siemiradzkiego",

        "Szpital Uniwersytecki":
            "Szpitala Uniwersyteckiego",

      "Szpital Rydygiera":
        "Szpitala Specjalistycznego im. Ludwika Rydygiera w Krakowie",

        "Szpital Narutowicza":
            "Szpitala Narutowicza",

        "Wojewódzki Szpital Specjalistyczny we Wrocławiu":
            "Wojewódzkiego Szpitala Specjalistycznego we Wrocławiu",

        "Szpital Matki Bożej Nieustającej Pomocy w Wołominie":
            "Szpitala Matki Bożej Nieustającej Pomocy w Wołominie",

        "Międzyleski Szpital Specjalistyczny w Warszawie":
            "Międzyleskiego Szpitala Specjalistycznego w Warszawie",

        "Rodzinna Strefa Narodzin w Skarżysku-Kamiennej":
            "Rodzinnej Strefy Narodzin w Skarżysku-Kamiennej",

        "Instytut Centrum Zdrowia Matki Polki w Łodzi":
            "Instytutu Centrum Zdrowia Matki Polki w Łodzi",

        "Szpital Wojewódzki w Poznaniu":
            "Szpitala Wojewódzkiego w Poznaniu",

        "Szpital Specjalistyczny w Kościerzynie":
            "Szpitala Specjalistycznego w Kościerzynie",

        "Uniwersytecki Szpital Kliniczny we Wrocławiu":
            "Uniwersyteckiego Szpitala Klinicznego we Wrocławiu",

        "Szpital Specjalistyczny PRO-FAMILIA w Rzeszowie":
            "Szpitala Specjalistycznego PRO-FAMILIA w Rzeszowie",

        "Wojewódzki Szpital w Tarnobrzegu":
            "Wojewódzkiego Szpitala w Tarnobrzegu",

        "Powiatowy Szpital Specjalistyczny w Stalowej Woli":
            "Powiatowego Szpitala Specjalistycznego w Stalowej Woli",

        "Szpital Wielospecjalistyczny w Gliwicach":
            "Szpitala Wielospecjalistycznego w Gliwicach",

        "Powiatowe Centrum Zdrowia w Malborku":
            "Powiatowego Centrum Zdrowia w Malborku",

        "Szpital im. Św. Jadwigi Śląskiej w Trzebnicy":
            "Szpitala im. Św. Jadwigi Śląskiej w Trzebnicy",

        "Szpital Specjalistyczny św. Zofii w Warszawie":
            "Szpitala Specjalistycznego św. Zofii w Warszawie",

        "Wojewódzki Szpital Specjalistyczny w Lublinie":
            "Wojewódzkiego Szpitala Specjalistycznego w Lublinie",

        "Wojewódzki Szpital Specjalistyczny im. Janusza Korczaka w Słupsku":
            "Wojewódzkiego Szpitala Specjalistycznego im. Janusza Korczaka w Słupsku",

        "Kliniczne Centrum Ginekologii, Położnictwa i Neonatologii w Opolu":
            "Klinicznego Centrum Ginekologii, Położnictwa i Neonatologii w Opolu",


        "Mazowiecki Szpital Bródnowski w Warszawie":
            "Mazowieckiego Szpitala Bródnowskiego w Warszawie",

        "Wojewódzki Szpital Specjalistyczny im. NMP w Częstochowie":
            "Wojewódzkiego Szpitala Specjalistycznego im. NMP w Częstochowie",

        "Szpital im. Rudolfa Weigla w Blachowni":
            "Szpitala im. Rudolfa Weigla w Blachowni",

        "Giżycka Ochrona Zdrowia":
            "Giżyckiej Ochrony Zdrowia",

        "Szpital Joannitas w Pszczynie":
            "Szpitala Joannitas w Pszczynie",

        "Szpital Powiatowy w Oświęcimiu":
            "Szpitala Powiatowego w Oświęcimiu",

        "Centralny Szpital Kliniczny UM w Łodzi":
            "Centralnego Szpitala Klinicznego UM w Łodzi",

        "Warszawski Szpital Południowy":
            "Warszawskiego Szpitala Południowego",

        "COPERNICUS – Szpital św. Wojciecha (Zaspa)":
            "Szpitala św. Wojciecha (Zaspa) w Gdańsku",

        "Uniwersyteckie Centrum Kliniczne GUMed (UCK)":
            "Uniwersyteckiego Centrum Klinicznego GUMed (UCK) w Gdańsku",

        "MSWiA w Bydgoszczy": "MSWiA w Bydgoszczy",

        "Szpital Uniwersytecki nr 2 im. dr. Jana Biziela w Bydgoszczy":
            "Szpitala Uniwersyteckiego nr 2 im. dr. Jana Biziela w Bydgoszczy",

        "Wojewódzki Szpital Specjalistyczny w Legnicy":
            "Wojewódzkiego Szpitala Specjalistycznego w Legnicy",

        "Wojewódzki Szpital Zespolony w Kielcach":
            "Wojewódzkiego Szpitala Zespolonego w Kielcach",

        "Szpital Specjalistyczny w Jaśle": "Szpitala Specjalistycznego w Jaśle",

        "Regionalny Szpital w Kołobrzegu": "Regionalnego Szpitala w Kołobrzegu",

        "Uniwersytecki Szpital Kliniczny nr 2 PUM w Szczecinie":
            "Uniwersyteckiego Szpitala Klinicznego nr 2 PUM w Szczecinie",

        "Wojewódzki Szpital Zespolony im. Ludwika Perzyny w Kaliszu":
            "Wojewódzkiego Szpitala Zespolonego im. Ludwika Perzyny w Kaliszu",

        "Centrum Zdrowia Tuchów":
            "Centrum Zdrowia Tuchów",

        "Szpital Powiatowy im. bł. Marty Wieckiej w Bochni":
            "Szpitala Powiatowego im. bł. Marty Wieckiej w Bochni",

        "Szpital Kliniczny im. ks. Anny Mazowieckiej – Karowa 2, Warszawa":
            "Szpitala Klinicznego im. ks. Anny Mazowieckiej – Karowa 2 w Warszawie",

        "Szpital Położniczo-Ginekologiczny Medikor w Nowym Sączu":
            "Szpitala Położniczo-Ginekologicznego Medikor w Nowym Sączu",

        "Szpital Powiatowy w Dzierżoniowie":
            "Szpitala Powiatowego w Dzierżoniowie",

        "Szpital Malarkiewicz i Spółka w Olsztynie":
            "Szpitala Malarkiewicz i Spółka w Olsztynie",
        "Szpital Wojewódzki w Olsztynie":
            "Szpitala Wojewódzkiego w Olsztynie",

         "Zespół Opieki Zdrowotnej w Świętochłowicach":
            "Zespołu Opieki Zdrowotnej w Świętochłowicach",
         "Miejski Szpital Zespolony w Olsztynie":
            "Miejskiego Szpitala Zespolonego w Olsztynie",

         "Szpital Morski im. PCK w Gdyni":
            "Szpitala Morskiego im. PCK w Gdyni",

         "Szpital Specjalistyczny im. A. Falkiewicza we Wrocławiu":
            "Szpitala Specjalistycznego im. A. Falkiewicza we Wrocławiu",

         "Beskidzkie Centrum Onkologii - Szpital Miejski im. Jana Pawła II w Bielsku-Białej":
            "Beskidzkiego Centrum Onkologii – Szpitala Miejskiego im. Jana Pawła II w Bielsku-Białej",

         "Wojewódzki Szpital Zespolony im. Jędrzeja Śniadeckiego w Białymstoku":
            "Wojewódzkiego Szpitala Zespolonego im. Jędrzeja Śniadeckiego w Białymstoku",

         "Szpital Wojewódzki im. Papieża Jana Pawła II w Zamościu":
            "Szpitala Wojewódzkiego im. Papieża Jana Pawła II w Zamościu",

         "Szpital Powiatowy im. Prałata J. Glowatzkiego w Strzelcach Opolskich":
            "Szpitala Powiatowego im. Prałata J. Glowatzkiego w Strzelcach Opolskich",

         "Szpital Wielospecjalistyczny im. dr. Ludwika Błażka w Inowrocławiu":
            "Szpitala Wielospecjalistycznego im. dr. Ludwika Błażka w Inowrocławiu",

        "Instytut Matki i Dziecka w Warszawie":
            "Instytutu Matki i Dziecka w Warszawie",

        "Szpital Kliniczny im. ks. Anny Mazowieckiej w Warszawie":
            "Szpitala Klinicznego im. ks. Anny Mazowieckiej w Warszawie",

        "Łużyckie Centrum Medyczne w Lubaniu":
           "NZOZ Łużyckie Centrum Medyczne w Lubaniu Sp. z o.o. – Centrum Narodzin",

        "Szpital Powiatowy SPZOZ w Mińsku Mazowieckim":
            "Samodzielny Publiczny Zespół Opieki Zdrowotnej w Mińsku Mazowieckim",

        "SP ZOZ w Hrubieszowie":
            "SP ZOZ w Hrubieszowie",

        "Szpital Uniwersytecki im. Karola Marcinkowskiego w Zielonej Górze":
            "Szpitala Uniwersyteckiego im. Karola Marcinkowskiego w Zielonej Górze",

        "Wojewódzki Szpital Zespolony w Toruniu":
            "Wojewódzkiego Szpitala Zespolonego im. L. Rydygiera w Toruniu",

        "Wielospecjalistyczny Szpital SPZOZ w Nowej Soli":
            "Wielospecjalistycznego Szpitala SPZOZ w Nowej Soli",

        "Medeor Szpital Wielospecjalistyczny w Łodzi":
            "Szpitala Wielospecjalistycznego Medeor w Łodzi",

        "Szpital Specjalistyczny im. F. Ceynowy w Wejherowie":
            "Szpitala Specjalistycznego im. F. Ceynowy w Wejherowie",

        "Szpital Miejski w Zabrzu":
            "Szpitala Miejskiego w Zabrzu",

        "Powiatowy Zespół Szpitali w Oleśnicy":
            "Powiatowego Zespołu Szpitali w Oleśnicy",

        "Szpital Miejski w Rudzie Śląskiej":
            "Szpitala Miejskiego w Rudzie Śląskiej",

        "Głogowski Szpital Powiatowy":
            "Głogowskiego Szpitala Powiatowego",

        "USK nr 1 PUM w Szczecinie – Police":
            "USK nr 1 PUM w Szczecinie – Police",

        "Wojewódzki Szpital Specjalistyczny nr 3 w Rybniku":
            "Wojewódzkiego Szpitala Specjalistycznego nr 3 w Rybniku",

        "Mazowiecki Szpital Specjalistyczny w Radomiu":
            "Mazowieckiego Szpitala Specjalistycznego w Radomiu",

        "Zespół Opieki Zdrowotnej w Suchej Beskidzkiej":
            "Zespołu Opieki Zdrowotnej w Suchej Beskidzkiej",

        "Dziecięcy Szpital Kliniczny UCK WUM – Żwirki i Wigury":
            "Dziecięcego Szpitala Klinicznego UCK WUM – Żwirki i Wigury",

        "Szpital Salve w Łodzi": "Szpitala Salve w Łodzi",

        "Szpital Powiatowy w Chrzanowie":
            "Szpitala Powiatowym w Chrzanowie",

        "Wojewódzki Szpital Specjalistyczny we Włocławku":
            "Wojewódzkiego Szpitala Specjalistycznego we Włocławku",

        "Wojewódzki Szpital Zespolony w Elblągu":
            "Wojewódzkiego Szpitala Zespolonego w Elblągu",

        "Ginekologiczno-Położniczy Szpital Kliniczny im. Heliodora Święcickiego w Poznaniu":
            "Ginekologiczno-Położniczego Szpitala Klinicznego im. Heliodora Święcickiego w Poznaniu",

        "Wojewódzkie Centrum Szpitalne Kotliny Jeleniogórskiej":
            "Wojewódzkiego Centrum Szpitalnego Kotliny Jeleniogórskiej",

        "Poliklinika Ginekologiczno-Położnicza Arciszewscy w Białymstoku":
            "Polikliniki Ginekologiczno-Położniczej Arciszewscy w Białymstoku",

        "Szpital w Knurowie":
            "Szpitala w Knurowie",

        "Szpital Śląski w Cieszynie":
            "Szpitalu Śląskim w Cieszynie",

        "Szpital Kliniczny im. dr. Emila Warmińskiego Politechniki Bydgoskiej - SPZOZ w Bydgoszczy":
            "Szpitala Klinicznego im. dr. Emila Warmińskiego Politechniki Bydgoskiej - SPZOZ w Bydgoszczy",

        "Szpital Pomnik Chrztu Polski w Gnieźnie":
            "Szpitala Pomnik Chrztu Polski w Gnieźnie",

        "Szpital Specjalistyczny im. Jędrzeja Śniadeckiego w Nowym Sączu":
            "Szpitala Specjalistycznego im. Jędrzeja Śniadeckiego w Nowym Sączu",

        "Zespół Zakładów Opieki Zdrowotnej w Ostrowie Wielkopolskim":
            "Zespołu Zakładów Opieki Zdrowotnej w Ostrowie Wielkopolskim",

        "Samodzielny Publiczny Zakład Opieki Zdrowotnej w Wieluniu":
            "Samodzielnego Publicznego Zakładu Opieki Zdrowotnej w Wieluniu",

        "Szpital św. Łukasza w Bolesławcu":
            "Szpitala św. Łukasza w Bolesławcu",

        "Specjalistyczny Szpital Wojewódzki w Ciechanowie":
            "Specjalistycznego Szpitala Wojewódzkiego w Ciechanowie",

        "Uniwersyteckie Centrum Kliniczne w Katowicach – Medyków 14":
            "Uniwersyteckiego Centrum Klinicznego w Katowicach – Medyków 14",

        "Warszawski Instytut Zdrowia Kobiet – Inflancka 6":
            "Warszawskiego Instytutu Zdrowia Kobiet – Inflancka 6",

        "Kliniczny Szpital Wojewódzki im. św. Jadwigi Królowej w Rzeszowie":
            "Klinicznego Szpitala Wojewódzkiego im. św. Jadwigi Królowej w Rzeszowie",

        "Szpital Specjalistyczny im. Świętej Rodziny w Warszawie – Madalińskiego":
            "Szpitala Specjalistycznego im. Świętej Rodziny w Warszawie – Madalińskiego",

        "Ośrodek Szpitalny im. M. Madurowicza w Łodzi":
            "Ośrodka Szpitalnego im. M. Madurowicza w Łodzi",

        "Szpital Średzki Serca Jezusowego w Środzie Wielkopolskiej":
            "Szpitala Średzkiego Serca Jezusowego w Środzie Wielkopolskiej",

        "Regionalny Szpital Specjalistyczny „Latawiec” w Świdnicy":
            "Regionalnego Szpitala Specjalistycznego „Latawiec” w Świdnicy",

        "Sosnowiecki Szpital Miejski w Sosnowcu":
            "Sosnowieckiego Szpitala Miejskiego w Sosnowcu",

        "Szpital św. Rodziny w Poznaniu":
            "Szpitala św. Rodziny w Poznaniu",

        "Szpital Praski w Warszawie":
            "Szpitala Praskiego w Warszawie",

        "Specjalistyczny Szpital Ginekologiczno-Położniczy im. B. Biernackiego w Wałbrzychu":
            "Specjalistycznego Szpitala Ginekologiczno-Położniczego im. B. Biernackiego w Wałbrzychu",

        "Regionalny Szpital Specjalistyczny w Grudziądzu":
            "Regionalnego Szpitala Specjalistycznego w Grudziądzu",

        "Szpital Miejski w Siedlcach":
            "Szpitala Miejskiego w Siedlcach",

        "Szpital Powiatowy w Chełmży":
            "Szpitala Powiatowego w Chełmży",


        "Pleszewskie Centrum Medyczne w Pleszewie":
            "Pleszewskiego Centrum Medycznego w Pleszewie",


        "SPZOZ Nr 1 w Bełżycach":
            "SPZOZ Nr 1 w Bełżycach",


        "Szpital Wojewódzki w Koszalinie":
            "Szpitala Wojewódzkiego w Koszalinie",

        "Szpital Powiatowy im. dr Henryka Jordana w Sulęcinie":
            "Szpitala Powiatowego im. dr. Henryka Jordana w Sulęcinie",

        "Katowickie Centrum Onkologii":
            "Katowickiego Centrum Onkologii",

        "Wojewódzki Szpital Specjalistyczny im. Marii Skłodowskiej-Curie w Zgierzu":
            "Wojewódzkiego Szpitala Specjalistycznego im. Marii Skłodowskiej-Curie w Zgierzu",

        "Mazowiecki Szpital Wojewódzki im. św. Jana Pawła II w Siedlcach":
            "Mazowieckiego Szpitala Wojewódzkiego im. św. Jana Pawła II w Siedlcach",

        "Wielospecjalistyczny Szpital w Ostrowcu Świętokrzyskim":
            "Wielospecjalistycznego Szpitala w Ostrowcu Świętokrzyskim",

    };

    return hospitalNames[hospitalName] || hospitalName;
}


function getPregnancyMessage(week) {
    if (week < 28) {
        return (
            "Masz jeszcze trochę czasu, ale możesz już spokojnie " +
            "zacząć kompletować potrzebne rzeczy."
        );
    }

    if (week < 32) {
        return (
            "To dobry moment, żeby rozpocząć pakowanie torby " +
            "bez pośpiechu i wybrać położną środowiskową."
        );
    }

    if (week < 36) {
        return (
            "Czas się spakować — warto mieć już większość " +
            "potrzebnych rzeczy gotowych. To także dobry moment, " +
            "żeby upewnić się, że masz wybraną położną środowiskową."
        );
    }

    return (
        "Torba powinna być już gotowa i ustawiona " +
        "w łatwo dostępnym miejscu."
    );
}

function renderProfileSummary() {
    console.log(userProfile);
    if (!userProfile) {
        return;
    }

    const progress = getCurrentPregnancyProgress();

    if (!progress) {
        return;
    }

    const week = progress.week;
    const day = progress.day;

    const deliveryLabel = getDeliveryTypeLabel(
        userProfile.deliveryType
    );

    if (profilePregnancyWeek) {
        profilePregnancyWeek.textContent =
            week +
            " tyg. + " +
            day +
            " dni";
    }
    const pregnancyDay =
    Math.max(
        0,
        Math.min(
            week * 7 + day,
            FULL_PREGNANCY_DAYS
        )
    );

    const pregnancyPercent =
        Math.round(
            (pregnancyDay / FULL_PREGNANCY_DAYS) * 100
        );

    const daysUntilDueDate =
        getDaysUntilDueDate();

    if (pregnancyProgressBar) {
        pregnancyProgressBar.style.width =
            pregnancyPercent + "%";
    }

    if (pregnancyProgressPercent) {
        pregnancyProgressPercent.textContent =
            pregnancyPercent + "%";
    }

    if (pregnancyProgress) {
        pregnancyProgress.setAttribute(
            "aria-valuenow",
            String(pregnancyPercent)
        );
    }

    if (pregnancyProgressText) {
        if (daysUntilDueDate > 1) {
            pregnancyProgressText.textContent =
                "Do planowanego terminu pozostało " +
                daysUntilDueDate +
                " dni.";
        } else if (daysUntilDueDate === 1) {
            pregnancyProgressText.textContent =
                "Do planowanego terminu pozostał 1 dzień.";
        } else if (daysUntilDueDate === 0) {
            pregnancyProgressText.textContent =
                "Planowany termin porodu przypada dzisiaj 🤍";
        } else {
            pregnancyProgressText.textContent =
                "Planowany termin porodu już minął.";
        }
    }

    const dueDate = parseLocalDate(
        userProfile.dueDate
    );

    let formattedDueDate = "Nie podano";

    if (
        dueDate &&
        !Number.isNaN(dueDate.getTime())
    ) {
        formattedDueDate =
            dueDate.toLocaleDateString(
                "pl-PL",
                {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                }
            );
    }

if (profileDueDate) {
    profileDueDate.textContent =
        formattedDueDate;
}

if (profileHospital) {
    profileHospital.textContent =
        userProfile.hospitalName
            ? getHospitalNameInGenitive(userProfile.hospitalName)
            : "Nie wybrano";
}

if (hospitalSourceNote) {
    hospitalSourceNote.hidden =
        userProfile.hospitalName !==
        "Instytut Centrum Zdrowia Matki Polki w Łodzi";
}

if (otherHospitalNote) {
    otherHospitalNote.hidden =
        userProfile.hospitalName !== "Inny szpital";
}

  profileSummaryMessage.textContent =
    getPregnancyMessage(week) +
    " Planowany rodzaj porodu: " +
    deliveryLabel +
    ".";

if (heroSubtitle) {
    if (currentListMode === "custom") {
        heroSubtitle.textContent =
            "Twoja własna lista do pakowania. " +
            "Dodawaj kategorie, planuj przygotowania " +
            "i odhaczaj wszystko w jednym miejscu! 💚";

    } else if (userProfile.hospitalName === "Inny szpital") {
        heroSubtitle.textContent =
            "Twoja interaktywna lista do pakowania";

    } else {
        heroSubtitle.textContent =
            "Twoja interaktywna lista do pakowania " +
            "opracowana na podstawie zaleceń " +
            getHospitalNameInGenitive(userProfile.hospitalName);
    }
}

    if (
        midwifeTip &&
        midwifeTipTitle &&
        midwifeTipText
    ) {
        if (week < 20) {
            midwifeTip.hidden = true;
        } else {
            midwifeTip.hidden = false;

            if (week < 32) {
                midwifeTipTitle.textContent =
                    "💡 To dobry moment";

                midwifeTipText.textContent =
                    "✅ Warto już wybrać położną środowiskową.";
            } else {
                midwifeTipTitle.textContent =
                    "💡 Pamiętaj";

                midwifeTipText.textContent =
                    "✅ Jeśli jeszcze nie masz wybranej " +
                    "położnej środowiskowej, warto zrobić to teraz.";
            }
        }
    }
}
function fillWizardWithProfile() {
    if (!userProfile) {
        return;
    }

    dueDateInput.value =
        userProfile.dueDate || "";

    hospitalNameSelect.value =
        userProfile.hospitalName || "";

    const deliveryRadio = document.querySelector(
        'input[name="delivery-type"][value="' +
        userProfile.deliveryType +
        '"]'
    );

    if (deliveryRadio) {
        deliveryRadio.checked = true;
    }

    renderPregnancyCalculation();
}

function showWizard() {
    fillWizardWithProfile();

    packingWizard.hidden = false;
    packingApp.hidden = true;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


function showPackingApp() {
    packingWizard.hidden = true;
    packingApp.hidden = false;

    renderProfileSummary();
    renderApp();
}

/* =========================
   LOCAL STORAGE
========================= */

function copyInitialItems(hospitalName) {
    const initialItems =
        getInitialItemsForHospital(hospitalName);

    return initialItems.map(function (item) {
        return {
            id: item.id,
            nazwa: item.nazwa,
            kategoria: item.kategoria,
            spakowane: false,
            przypiete: item.przypiete === true
        };
    });
}


function saveItems(itemsToSave) {
    const hospitalName = userProfile
        ? userProfile.hospitalName
        : "Szpital Ujastek";

    localStorage.setItem(
        getStorageKey(hospitalName),
        JSON.stringify(itemsToSave)
    );
}


function loadItems() {
    const hospitalName = userProfile
            ? userProfile.hospitalName
            : "Szpital Ujastek";

    const savedItems = localStorage.getItem(
        getStorageKey(hospitalName)
    );

    if (!savedItems) {
        const freshItems = copyInitialItems(hospitalName);
        saveItems(freshItems);
        return freshItems;
    }

    try {
        const parsedItems = JSON.parse(savedItems);

        if (!Array.isArray(parsedItems)) {
            throw new Error(
                "Zapisana lista nie jest tablicą."
            );
        }

        return parsedItems.map(function (item) {
            return {
                id: item.id,
                nazwa: item.nazwa,
                kategoria: item.kategoria,
                spakowane: item.spakowane === true,
                wlasny: item.wlasny === true,
                przypiete: item.przypiete === true
            };
        });
    } catch (error) {
        console.error(
            "Nie udało się odczytać listy:",
            error
        );

        const freshItems = copyInitialItems(hospitalName);
        saveItems(freshItems);

        return freshItems;
    }
}


let items = loadItems();


/* =========================
   TWORZENIE ELEMENTU LISTY
========================= */

function createItemRow(item) {
    const row = document.createElement("div");
    row.className = "item-row";

    if (item.spakowane) {
        row.classList.add("checked");
    }
    if (item.przypiete) {
        row.classList.add("pinned");
    }

    const checkboxButton = document.createElement("button");
    checkboxButton.type = "button";
    checkboxButton.className = "checkbox-btn";
    checkboxButton.textContent = item.spakowane
        ? "✅"
        : "⭕";

    checkboxButton.setAttribute(
        "aria-label",
        item.spakowane
            ? "Oznacz " + item.nazwa + " jako niespakowane"
            : "Oznacz " + item.nazwa + " jako spakowane"
    );

    checkboxButton.addEventListener(
        "click",
        function () {
            toggleItem(item.id);
        }
    );

    const itemName = document.createElement("span");
    itemName.className = "item-name";
    itemName.textContent = item.nazwa;

    const affiliateProduct = getAffiliateProduct(item.nazwa);
    const partnerProduct = getPartnerProduct(item.nazwa);

    let affiliateLink = null;

    if (affiliateProduct && !item.wlasny) {
        affiliateLink = document.createElement("a");
        affiliateLink.className = "affiliate-link";
        affiliateLink.href = affiliateProduct.url;
        affiliateLink.target = "_blank";
        affiliateLink.rel = "sponsored nofollow noopener";
        affiliateLink.textContent = "🛍️ " + affiliateProduct.label;

        affiliateLink.setAttribute(
            "aria-label",
            affiliateProduct.label + ": " + item.nazwa
        );
    }
    let partnerLink = null;

    if (partnerProduct && !item.wlasny) {
        partnerLink = document.createElement("a");
        partnerLink.className = "affiliate-link";
        partnerLink.href = partnerProduct.url;
        partnerLink.target = "_blank";
        partnerLink.rel = "noopener";
        const partnerLogo = document.createElement("img");
        partnerLogo.src = "/static/images/lulo-logo.jpg";
        partnerLogo.alt = "LULO HANDMADE";
        partnerLogo.className = "partner-logo";

        partnerLink.appendChild(partnerLogo);
        partnerLink.appendChild(
            document.createTextNode(" " + partnerProduct.label)
        );

        partnerLink.setAttribute(
            "aria-label",
            partnerProduct.label + ": " + item.nazwa
        );
    }

    const pinButton = document.createElement("button");
    pinButton.type = "button";
    pinButton.className = "pin-btn";

    if (item.przypiete) {
        pinButton.classList.add("active");
    }

    pinButton.textContent = "📌";

    pinButton.setAttribute(
        "aria-label",
        item.przypiete
            ? "Odepnij " + item.nazwa
            : "Przypnij " + item.nazwa + " jako ważne"
    );

    pinButton.setAttribute(
        "title",
        item.przypiete
            ? "Odepnij"
            : "Przypnij jako ważne"
    );

    pinButton.addEventListener(
        "click",
        function () {
            togglePinned(item.id);
        }
    );

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.textContent = "❌";

    deleteButton.setAttribute(
        "aria-label",
        "Usuń " + item.nazwa
    );

    deleteButton.addEventListener(
        "click",
        function () {
            deleteItem(item.id);
        }
    );

    row.appendChild(checkboxButton);
    row.appendChild(itemName);

    if (affiliateLink) {
        row.appendChild(affiliateLink);
    }
    if (partnerLink) {
        row.appendChild(partnerLink);
    }

    row.appendChild(pinButton);
    row.appendChild(deleteButton);

    return row;
}


/* =========================
   RENDEROWANIE KATEGORII
========================= */

function renderCategory(category, container) {
    container.innerHTML = "";

    const categoryItems = items
        .filter(function (item) {
            return item.kategoria === category;
        })
        .sort(function (firstItem, secondItem) {
            if (
                firstItem.przypiete === true &&
                secondItem.przypiete !== true
            ) {
                return -1;
            }

            if (
                firstItem.przypiete !== true &&
                secondItem.przypiete === true
            ) {
                return 1;
            }

            return 0;
        });

    if (categoryItems.length === 0) {
        const emptyMessage = document.createElement("p");

        emptyMessage.className = "empty-category";
        emptyMessage.textContent =
            "Brak elementów w tej kategorii.";

        container.appendChild(emptyMessage);
        return;
    }

    categoryItems.forEach(
        function (item) {
            const row = createItemRow(item);
            container.appendChild(row);
        }
    );
}


/* =========================
   PASEK POSTĘPU
========================= */

function launchConfetti() {
    const confettiColors = [
        "#bcc9b7",
        "#d9c79e",
        "#e8b9ad",
        "#aabca6",
        "#f1d9a7"
    ];

    confettiContainer.innerHTML = "";

    for (let index = 0; index < 28; index += 1) {
        const piece = document.createElement("span");

        piece.className = "confetti-piece";

        piece.style.left =
            Math.random() * 100 + "%";

        piece.style.backgroundColor =
            confettiColors[
                Math.floor(
                    Math.random() * confettiColors.length
                )
            ];

        piece.style.animationDelay =
            Math.random() * 0.45 + "s";

        piece.style.animationDuration =
            1.4 + Math.random() * 0.8 + "s";

        piece.style.transform =
            "rotate(" + Math.random() * 360 + "deg)";

        confettiContainer.appendChild(piece);
    }

    window.setTimeout(function () {
        confettiContainer.innerHTML = "";
    }, 2600);
}

let previousPercent = null;

function getVisibleItems() {
    if (shouldShowCesareanSection()) {
        return items;
    }

    return items.filter(function (item) {
        return item.kategoria !== "Cesarskie cięcie";
    });
}

function renderProgress() {
    const visibleItems = getVisibleItems();
    const total = visibleItems.length;

    const packed = visibleItems.filter(
        function (item) {
            return item.spakowane === true;
        }
    ).length;

    const percent = total > 0
        ? Math.round((packed / total) * 100)
        : 0;

    progressDescription.textContent =
        packed + " z " + total + " rzeczy spakowanych";

    progressPercent.textContent =
        percent + "%";

    progressBarFill.style.width =
        percent + "%";

    progressBar.setAttribute(
        "aria-valuenow",
        String(percent)
    );

    const isComplete =
        percent === 100 && total > 0;

    progressComplete.hidden = !isComplete;

    if (
        isComplete &&
        previousPercent !== null &&
        previousPercent < 100
    ) {
        progressComplete.classList.remove("celebrate");

        void progressComplete.offsetWidth;

        progressComplete.classList.add("celebrate");

        launchConfetti();
    }

    if (!isComplete) {
        progressComplete.classList.remove("celebrate");
    }

    previousPercent = percent;
}


/* =========================
   RENDEROWANIE APLIKACJI
========================= */

function shouldShowCesareanSection() {
    if (!userProfile) {
        return false;
    }

    return (
        userProfile.deliveryType === "cesarskie-ciecie" ||
        userProfile.deliveryType === "nie-wiem"
    );
}


function renderCesareanSection() {
    const isVisible = shouldShowCesareanSection();

    if (cesareanSection) {
        cesareanSection.hidden = !isVisible;
    }

    if (cesareanCategoryOption) {
        cesareanCategoryOption.hidden = !isVisible;
        cesareanCategoryOption.disabled = !isVisible;
    }

    if (isVisible && cesareanList) {
        renderCategory(
            "Cesarskie cięcie",
            cesareanList
        );

        if (
            userProfile &&
            userProfile.hospitalName ===
                "Wojewódzki Szpital Specjalistyczny we Wrocławiu"
        ) {
            const info = document.createElement("p");

            info.className = "cesarean-hospital-info";

            info.textContent =
                "ℹ️ Szpital nie publikuje osobnej wyprawki do planowanego " +
                "cięcia cesarskiego. Dodatkowe pozycje pochodzą z informacji " +
                "dotyczących planowego przyjęcia do szpitala.";

            cesareanList.prepend(info);
        }

    } else if (
        itemCategorySelect &&
        itemCategorySelect.value === "Cesarskie cięcie"
    ) {
        setActiveCategory("Dokumenty");
    }
}

function renderHospitalProvidedInfo() {
    if (
        !hospitalProvidedCard ||
        !hospitalProvidedList ||
        !userProfile
    ) {
        return;
    }

    hospitalProvidedList.innerHTML = "";

    const selectedHospitalInfo =
        hospitalInfo[userProfile.hospitalName];

    const providedItems =
        selectedHospitalInfo &&
        Array.isArray(selectedHospitalInfo.zapewnia)
            ? selectedHospitalInfo.zapewnia
            : [];

    if (providedItems.length === 0) {
        hospitalProvidedCard.hidden = true;
        return;
    }

    providedItems.forEach(function (item) {
        const listItem = document.createElement("li");
        listItem.textContent = item;
        hospitalProvidedList.appendChild(listItem);
    });

    hospitalProvidedCard.hidden = false;
}

function renderHospitalFacts() {
    if (
        !hospitalFactsCard ||
        !hospitalFactsList ||
        !userProfile
    ) {
        return;
    }

    hospitalFactsList.innerHTML = "";

    if (hospitalFactsSource) {
        hospitalFactsSource.textContent = "";
        hospitalFactsSource.hidden = true;
    }

    const selectedHospitalInfo =
        hospitalInfo[userProfile.hospitalName];

    const facts =
        selectedHospitalInfo &&
        Array.isArray(selectedHospitalInfo.warto_wiedziec)
            ? selectedHospitalInfo.warto_wiedziec
            : [];

    if (facts.length === 0) {
        hospitalFactsCard.hidden = true;
        return;
    }

    facts.forEach(function (fact) {
        const listItem = document.createElement("li");
        listItem.textContent = fact;
        hospitalFactsList.appendChild(listItem);
    });

    if (
        hospitalFactsSource &&
        selectedHospitalInfo &&
        selectedHospitalInfo.warto_wiedziec_zrodlo
    ) {
        hospitalFactsSource.textContent =
            "Źródło: " +
            selectedHospitalInfo.warto_wiedziec_zrodlo;

        hospitalFactsSource.hidden = false;
    }

    hospitalFactsCard.hidden = false;
}

function renderApp() {
    renderCategory(
        "Dokumenty",
        documentsList
    );

    renderCategory(
        "Dla Mamy",
        motherList
    );

    renderCesareanSection();

    renderCategory(
        "Dla Maluszka",
        babyList
    );

    renderCategory(
        "Dla Taty",
        fatherList
    );

   renderHospitalProvidedInfo();
    renderHospitalFacts();
    renderProgress();
}

/* =========================
   PRZYPINANIE WAŻNYCH RZECZY
========================= */

function togglePinned(itemId) {
    items = items.map(
        function (item) {
            if (item.id !== itemId) {
                return item;
            }

            return {
                id: item.id,
                nazwa: item.nazwa,
                kategoria: item.kategoria,
                spakowane: item.spakowane === true,
                wlasny: item.wlasny === true,
                przypiete: item.przypiete !== true
            };
        }
    );

    saveItems(items);
    renderApp();
}


/* =========================
   ODHACZANIE ELEMENTÓW
========================= */

function toggleItem(itemId) {
    items = items.map(
        function (item) {
            if (item.id !== itemId) {
                return item;
            }

            return {
                id: item.id,
                nazwa: item.nazwa,
                kategoria: item.kategoria,
                spakowane: !item.spakowane,
                wlasny: item.wlasny === true,
                przypiete: item.przypiete === true
            };
        }
    );

    saveItems(items);
    renderApp();
}


/* =========================
   USUWANIE ELEMENTÓW
========================= */

function deleteItem(itemId) {
    const selectedItem = items.find(
        function (item) {
            return item.id === itemId;
        }
    );

    if (!selectedItem) {
        return;
    }

    const shouldDelete = window.confirm(
        "Czy na pewno chcesz usunąć „" +
        selectedItem.nazwa +
        "”?"
    );

    if (!shouldDelete) {
        return;
    }

    items = items.filter(
        function (item) {
            return item.id !== itemId;
        }
    );

    saveItems(items);
    renderApp();
}

function setActiveCategory(category) {
    itemCategorySelect.value = category;

    categoryButtons.forEach(function (button) {
        const isSelected =
            button.dataset.category === category;

        button.classList.toggle(
            "active",
            isSelected
        );

        button.setAttribute(
            "aria-pressed",
            String(isSelected)
        );
    });
}


categoryButtons.forEach(function (button) {
    button.addEventListener(
        "click",
        function () {
            setActiveCategory(
                button.dataset.category
            );
        }
    );
});


/* =========================
   DODAWANIE WŁASNYCH RZECZY
========================= */

function createCustomItem(name, category) {
    return {
        id:
            "custom-" +
            Date.now() +
            "-" +
            Math.random().toString(16).slice(2),
        nazwa: name,
        kategoria: category,
        spakowane: false,
        wlasny: true,
        przypiete: false
    };
}


addItemForm.addEventListener(
    "submit",
    function (event) {
        event.preventDefault();

        const name = itemNameInput.value.trim();
        const category = itemCategorySelect.value;

        const allowedCategories = [
            "Dokumenty",
            "Dla Mamy",
            "Cesarskie cięcie",
            "Dla Maluszka",
            "Dla Taty"
        ];

        if (
            name === "" ||
            !allowedCategories.includes(category)
        ) {
            return;
        }

        const newItem = createCustomItem(
            name,
            category
        );

        items.push(newItem);

        saveItems(items);
        renderApp();

        addItemForm.reset();
        setActiveCategory("Dokumenty");
        itemNameInput.focus();
    }
);

/* =========================
   ZAPISYWANIE LISTY DO PDF
========================= */

if (printListButton) {
    printListButton.addEventListener("click", async function () {
        if (window.Capacitor?.getPlatform() === "ios") {
            try {
                const visibleItems = getVisibleItems();

                const categoryNames = [
                    "Dokumenty",
                    "Dla Mamy",
                    "Cesarskie cięcie",
                    "Dla Maluszka",
                    "Dla Taty"
                ];

                const categories = categoryNames.map(function (name) {
                    return {
                        name: name,
                        items: visibleItems
                            .filter(item => item.kategoria === name)
                            .sort((a, b) =>
                                Number(b.przypiete === true) -
                                Number(a.przypiete === true)
                            )
                            .map(item => ({
                                name: item.nazwa,
                                checked: item.spakowane === true
                            }))
                    };
                }).filter(category => category.items.length > 0);

                await exportNativePDF(
                    categories,
                    "Moja lista do szpitala"
                );

            } catch (error) {
                console.error("Błąd eksportu PDF:", error);
                alert("Nie udało się zapisać PDF.");
            }

            return;
        }

        window.print();
    });
}


/* =========================
   RESETOWANIE LISTY
========================= */

resetListButton.addEventListener(
    "click",
    function () {
        const shouldReset = window.confirm(
            "Czy na pewno chcesz rozpocząć pakowanie od nowa? " +
            "Wszystkie zaznaczenia i własne elementy zostaną usunięte."
        );

        if (!shouldReset) {
            return;
        }

        items = copyInitialItems(
            userProfile.hospitalName
        );

        saveItems(items);
        renderApp();
    }
);

dueDateInput.addEventListener(
    "change",
    function () {
        const previousProfile = userProfile || {};

        userProfile = {
            dueDate: dueDateInput.value,
            pregnancyAdjustmentDays: 0,
            deliveryType:
                previousProfile.deliveryType || "",
            hospitalName:
                previousProfile.hospitalName || ""
        };

        renderPregnancyCalculation();
    }
);

savePregnancyCorrectionButton.addEventListener(
    "click",
    function () {
        if (!dueDateInput.value) {
            alert(
                "Najpierw wybierz planowany termin porodu."
            );
            return;
        }

        const correctedWeek = Number(
            correctedWeekInput.value
        );

        const correctedDay = Number(
            correctedDayInput.value
        );

        if (
            !Number.isInteger(correctedWeek) ||
            correctedWeek < 0 ||
            correctedWeek > 42
        ) {
            alert(
                "Podaj liczbę ukończonych tygodni od 0 do 42."
            );
            return;
        }

        if (
            !Number.isInteger(correctedDay) ||
            correctedDay < 0 ||
            correctedDay > 6
        ) {
            alert(
                "Podaj liczbę dni od 0 do 6."
            );
            return;
        }

        const calculatedPregnancyDay =
            calculatePregnancyDay(
                dueDateInput.value
            );

        const correctedPregnancyDay =
            correctedWeek * 7 +
            correctedDay;

        userProfile.dueDate =
            dueDateInput.value;

        userProfile.pregnancyAdjustmentDays =
            correctedPregnancyDay -
            calculatedPregnancyDay;

        renderPregnancyCalculation();
    }
);

removePregnancyCorrectionButton.addEventListener(
    "click",
    function () {
        if (!userProfile) {
            return;
        }

        userProfile.pregnancyAdjustmentDays = 0;

        correctedWeekInput.value = "";
        correctedDayInput.value = "";

        renderPregnancyCalculation();
    }
);
/* =========================
   PODGLĄD WYBRANEGO SZPITALA
========================= */

if (hospitalNameSelect) {
    hospitalNameSelect.addEventListener("change", function () {
        const selectedHospital = hospitalNameSelect.value;

        if (!heroSubtitle) {
            return;
        }

        if (
            selectedHospital === "" ||
            selectedHospital === "Inny szpital"
        ) {
            heroSubtitle.textContent =
                "Twoja interaktywna lista do pakowania";
        } else {
            heroSubtitle.textContent =
                "Twoja interaktywna lista do pakowania " +
                "opracowana na podstawie zaleceń " +
                getHospitalNameInGenitive(selectedHospital);
        }
    });
}

/* =========================
   OBSŁUGA KREATORA
========================= */

wizardForm.addEventListener(
    "submit",
    function (event) {
        event.preventDefault();

        const dueDate =
            dueDateInput.value;

        const selectedDeliveryType =
            document.querySelector(
                'input[name="delivery-type"]:checked'
            );

        const hospitalName =
            hospitalNameSelect.value;

        if (
            dueDate === "" ||
            !selectedDeliveryType ||
            hospitalName === ""
        ) {
            return;
        }

        const adjustmentDays =
            userProfile &&
            Number.isFinite(
                Number(
                    userProfile.pregnancyAdjustmentDays
                )
            )
                ? Number(
                    userProfile.pregnancyAdjustmentDays
                )
                : 0;

        userProfile = {
            dueDate: dueDate,
            pregnancyAdjustmentDays:
                adjustmentDays,
            deliveryType:
                selectedDeliveryType.value,
            hospitalName: hospitalName
        };

        saveProfile(userProfile);

        items = loadItems();

        saveItems(items);

        showPackingApp();
        });

/* OBSŁUGA PRZYCISKU ZMIEŃ USTAWIENIA */

if (editProfileButton) {
    editProfileButton.addEventListener(
        "click",
        function () {
            showWizard();
        }
    );
}

/* =========================x
   START APLIKACJI
========================= */

if (currentListMode === "custom") {

    // Otwieramy własną checklistę
    packingWizard.hidden = true;
    packingApp.hidden = true;

    const customListApp =
        document.getElementById("custom-list-app");

    if (customListApp) {
        customListApp.hidden = false;
        renderCustomCategories();
    }

} else {

    // Dotychczasowa lista szpitalna
    if (userProfile) {
        showPackingApp();
    } else {
        showWizard();
    }

}

/* =========================
   PWA - SERVICE WORKER
========================= */

if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
        navigator.serviceWorker
            .register("/service-worker.js")
            .then(function (registration) {
                console.log(
                    "Service Worker działa:",
                    registration.scope
                );
            })
            .catch(function (error) {
                console.error(
                    "Błąd Service Workera:",
                    error
                );
            });
    });
}

// =========================
// PROŚBA O DODANIE SZPITALA
// =========================

const hospitalRequestToggle = document.getElementById("hospital-request-toggle");
const hospitalRequestForm = document.getElementById("hospital-request-form");
const hospitalRequestSend = document.getElementById("hospital-request-send");
const requestedHospital = document.getElementById("requested-hospital");

if (
    hospitalRequestToggle &&
    hospitalRequestForm &&
    hospitalRequestSend &&
    requestedHospital
) {
    hospitalRequestToggle.addEventListener("click", () => {
        hospitalRequestForm.hidden = !hospitalRequestForm.hidden;

        if (!hospitalRequestForm.hidden) {
            requestedHospital.focus();
        }
    });

    hospitalRequestSend.addEventListener("click", () => {
        const hospitalName = requestedHospital.value.trim();

        if (!hospitalName) {
            alert("Wpisz proszę nazwę szpitala 🤍");
            requestedHospital.focus();
            return;
        }

        const subject = encodeURIComponent(
            "Prośba o dodanie szpitala do Just Pack It"
        );

        const body = encodeURIComponent(
`Cześć!

Chciałabym poprosić o dodanie szpitala do Just Pack It:

🏥 ${hospitalName}

Dziękuję! 🤍`
        );

        window.location.href =
            `mailto:natalia.lukawska91@gmail.com?subject=${subject}&body=${body}`;
    });
}