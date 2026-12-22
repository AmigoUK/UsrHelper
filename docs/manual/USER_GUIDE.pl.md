# UsrHelper — Instrukcja użytkownika

> Wersja wtyczki: 0.59.0 · [English version](USER_GUIDE.en.md)

**UsrHelper** to wtyczka do przeglądarki Chrome, która ułatwia zgłaszanie uwag podczas wdrożeń oprogramowania. Robisz zrzut ekranu z adnotacjami albo nagrywasz screencast z komentarzem głosowym, a gotowy raport zapisuje się na Twoim dysku i jednym kliknięciem trafia do emaila. Wszystko zostaje na Twoim komputerze — wtyczka nie wysyła danych na żaden serwer.

---

## Spis treści

1. [Instalacja](#1-instalacja)
2. [Pierwsza konfiguracja](#2-pierwsza-konfiguracja)
3. [Zrzuty ekranu](#3-zrzuty-ekranu)
4. [Edytor adnotacji](#4-edytor-adnotacji)
5. [Nagrywanie screencastów](#5-nagrywanie-screencastów)
6. [Historia i profile projektów](#6-historia-i-profile-projektów)
7. [Co zawiera raport](#7-co-zawiera-raport)
8. [Rozwiązywanie problemów (FAQ)](#8-rozwiązywanie-problemów-faq)

---

## 1. Instalacja

**Najprościej — [zainstaluj z Chrome Web Store](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic).** Jedno kliknięcie, automatyczne aktualizacje, nic więcej nie trzeba robić. Potem przejdź od razu do [Pierwszej konfiguracji](#2-pierwsza-konfiguracja).

Dalsza część tego rozdziału opisuje instalację ręczną — potrzebujesz jej tylko wtedy, gdy Twoja firma blokuje Web Store albo chcesz uruchomić konkretną wersję.

1. Pobierz najnowszy plik `usrhelper-X.Y.Z-chrome.zip` z [GitHub Releases](https://github.com/AmigoUK/UsrHelper/releases/latest).
2. Rozpakuj archiwum do stałego folderu (np. `C:\UsrHelper` albo `~/UsrHelper`). **Folder musi pozostać na dysku** — Chrome ładuje wtyczkę z tego miejsca.
3. Otwórz `chrome://extensions` i włącz **Tryb dewelopera** (przełącznik w prawym górnym rogu).
4. Kliknij **Załaduj rozpakowane** (Load unpacked) i wskaż rozpakowany folder (ten z plikiem `manifest.json`).
5. Przypnij ikonę **U** do paska: kliknij ikonę puzzla → pinezka obok „UsrHelper".

![Strona chrome://extensions z załadowaną wtyczką](images/install-extensions-page.png)

**Aktualizacja:** pobierz nowy zip, podmień zawartość folderu i kliknij ⟳ (Odśwież) przy wtyczce na `chrome://extensions`.

## 2. Pierwsza konfiguracja

W pełnej historii zapisz potwierdzony numer zgłoszenia, a następnie wklej jego adres HTTPS z tego samego portalu. Link pozostaje na urządzeniu. Zmiana numeru usuwa powiązanie. Po zapisaniu ponownego testu sprawdź i skopiuj porównanie. Otwórz pierwotne zgłoszenie i wklej aktualizację. Rozszerzenie nie wysyła jej automatycznie.

Opcjonalnie zapisz jeden adres pomocy Freshdesk obok portalu projektu. W czytniku zmień temat, potwierdź odbiorcę i sprawdź pliki przed otwarciem poczty. Dodaj załączniki ręcznie. Rozszerzenie nie załącza ani nie wysyła plików. Jeśli wiadomość jest zbyt długa lub poczta się nie otwiera, skopiuj pełny tekst. Zapisz numer dopiero po potwierdzeniu zgłoszenia.

Zapisz adres formularza Jira i nazwy jego pól dla każdego projektu. W widoku Przygotuj zgłoszenie kopiuj oddzielnie podsumowanie, sprawdzony opis i wersję. Odpowiedzi na pytania projektu są częścią opisu. Zaznacz każdą odpowiedź ręcznie dla przypisanego pola. Brakujące i wymagane dane uzupełnij w portalu. Rozszerzenie nie wysyła zgłoszeń do Jira przez e-mail ani API.

W ustawieniach projektu wybierz help desk i zapisz adres HTTPS formularza na tym urządzeniu. Otwórz JSON lub ZIP w czytniku, wyklucz wrażliwe pola, wybierz Przygotuj zgłoszenie i wskaż projekt. Sprawdź tekst i domenę. Kopiowanie zapisuje tekst w schowku. Otwarcie portalu nie wysyła raportu. Wklej treść i wyślij zgłoszenie ręcznie.

W ustawieniach projektu wpisz do trzech opcjonalnych pytań i zapisz. Pytania podlegają synchronizacji ustawień Chrome i nie trafiają do pliku profilu. Odpowiedzi pozostają osobno podczas edycji swobodnej i krokowej. Do opisu trafiają tylko niepuste odpowiedzi zgodne z projektem, pozycją i treścią pytania. Wcześniejsze odpowiedzi możesz przepisać lub usunąć z lokalnego szkicu.

W domyślnym szablonie błędu wybierz Użyj osobnych pól, aby opisać kroki, oczekiwany i rzeczywisty wynik. Puste sekcje są opcjonalne. Wróć do swobodnego tekstu, aby zmienić połączony opis. Własne szablony pozostają bez zmian.

W ustawieniach projektu wybierz pomijane pola. Przed udostępnieniem sprawdź raport i w razie potrzeby zmień wykluczenia. Wznowione szkice zachowują wcześniejsze wykluczenia. Plik profilu nie zawiera tych ustawień.

Karty bez zmian odświeżają się automatycznie. Jeśli podczas edycji ustawienia zmienią się w innej karcie, porównaj zapisane wartości ze szkicem. Możesz je wczytać lub zachować szkic. Zapis szkicu po porównaniu zastąpi te ustawienia. Zbyt duży szkic można dalej edytować.

Otwórz ustawienia: kliknij ikonę **U** → **⚙ Settings** (albo `chrome://extensions` → UsrHelper → Szczegóły → Opcje rozszerzenia).

![Strona ustawień](images/settings.png)

Ustaw kolejno:

| Sekcja | Co wpisać |
|---|---|
| **Language** | `Polski` — cały interfejs przełączy się na polski (domyślnie English). |
| **Dane zgłaszającego** | Nr klienta, firma, imię, nazwisko i numer AnyDesk — trafiają do każdego raportu i emaila, żeby developer wiedział, kto zgłasza i jak się połączyć. |
| **Profile projektów** | Adresy email odbiorców (**Email to**) i kopii (**CC**) rozdzielone przecinkami, prefiks tematu (np. `[Projekt X]`), **podfolder w Pobranych** gdzie lądują pliki, opcjonalny szablon opisu oraz limity nagrania (długość klipu / maksymalny czas). |
| **Przełączniki** | Wizualizacja kliknięć i klawiszy na nagraniu, znacznik czasu, dymek z kamerką, śledzenie ścieżki kliknięć, przechwytywanie błędów konsoli. |
| **Pozycja dymka z kamerką** | Róg, w którym dymek startuje. Przeciągnięcie dymka na stronie też go przesuwa; ustawienie pokazuje wtedy „Tam, gdzie ostatnio go przeciągnięto”. |

![Ustawienia nagrywania — przełączniki i róg dymka z kamerką](images/settings-recording.png)

Kliknij **Zapisz ustawienia** u góry lub na dole strony. Oba przyciski uaktywniają się po zmianie wartości. Jeśli zamkniesz lub odświeżysz kartę przed zapisem, Chrome poprosi o potwierdzenie. Język zmienia się od razu.

Przycisk **+** dodaje zakładkę projektu. Kliknij **Ustaw jako domyślny**, by przenieść ★ na ten projekt. Numer klienta w projekcie zastępuje numer ogólny w raporcie, wiadomości i skopiowanym tekście. Zostaw pole puste, by korzystać z numeru ogólnego. Domeny projektu oddziel przecinkami, np. `app.example.com, *.staging.example.com`. Po włączeniu przechwytywania błędów rozszerzenie uwzględnia `console.error` na domenach ze wszystkich profili. Wyłączone ścieżki kliknięć i błędy nie trafiają do tymczasowej kopii zrzutu. Zamknięcie ostatniej karty edytora usuwa niezapisany zrzut. Początkowo wszystkie listy są puste.

### Tymczasowe kopie zrzutów

Kliknij **Odrzuć zrzut** i potwierdź zamknięcie karty. Anuluj, aby kontynuować edycję. Zapisanie zrzutu lub zamknięcie ostatniej karty edytora zwykle usuwa tymczasowy oryginał. Odświeżenie niezapisanej karty przywraca oryginał bez wprowadzonych zmian. Jeśli ten sam zrzut jest otwarty w drugiej karcie, oryginał pozostaje dostępny.

![Ustawienia zrzutów i usuwania kopii](images/capture-retention.png)

**Usuwanie porzuconych kopii zrzutów** jest domyślnie wyłączone. Aby usuwać kopie pozostałe po awarii, wybierz 24 godziny, 7 lub 30 dni i kliknij **Zapisz ustawienia**. Czas liczy się od wykonania zrzutu. Rozszerzenie sprawdza wiek kopii po zapisaniu nowego okresu lub otwarciu panelu rozszerzenia. Nie usuwa otwartych zrzutów, pobranych plików ani historii.

### Opcjonalny szablon błędu

W zakładce projektu kliknij **Dodaj szablon błędu** pod polem **Szablon opisu**. Pod dotychczasową treścią pojawią się trzy sekcje — kroki do odtworzenia, oczekiwany wynik i rzeczywisty wynik. Dostosuj tekst i kliknij **Zapisz ustawienia**. Dopóki dodane sekcje pozostają bez zmian, możesz cofnąć ich dodanie przyciskiem **Usuń szablon błędu**. Pozostaw puste pole, jeśli wolisz domyślnie pisać własny opis.

![Projekt z szablonem błędu](images/project-template.png)

Nowe zrzuty i nagrania korzystają z zapisanej treści także po zmianie języka interfejsu. Szablon trafia do eksportu profilu. Aby zacząć pojedynczy opis od zera, przed edycją kliknij **Pisz bez szablonu w tym zgłoszeniu**. Po rozpoczęciu edycji nadal możesz ręcznie zmienić lub usunąć dowolny fragment.

## 3. Zrzuty ekranu

W ustawieniach wybierz Przypisz skróty w Chrome i znajdź UsrHelper. Ustaw wolną kombinację dla widocznego obszaru lub zaznaczenia. Początkowo oba skróty są puste. Esc anuluje zaznaczenie. Sprawdź sugerowany projekt w edytorze.

W oknie rozszerzenia wybierz Otwórz lub wklej obraz. Wskaż projekt, następnie plik PNG lub JPEG albo wklej obraz. Raport pomija dane strony, urządzenia i czas wykonania zdjęcia.

Nad przyciskiem zrzutu widoku wybierz Teraz, 3 s lub 5 s, a następnie otwórz menu lub dymek. Aby anulować odliczanie, ponownie otwórz rozszerzenie. Zmiana karty lub strony przerywa zrzut.

Zmiana karty lub strony podczas wykonywania zrzutu anuluje operację. Wróć do właściwej strony i ponownie wybierz tryb zrzutu. Po zrzucie całej strony wrócisz do początkowego miejsca przewijania.

Kliknij ikonę **U** na pasku:

![Popup wtyczki](images/popup.png)

Jeśli masz kilka projektów, sprawdź profil nad przyciskami zrzutu. Rozszerzenie wybiera pierwszy profil pasujący do domeny strony. Jeśli żaden nie pasuje, wybiera domyślny (★). Możesz zmienić wybór na czas jednego zrzutu lub nagrania.

Do wyboru są trzy tryby:

- **📷 Zrzut widocznego obszaru** — natychmiastowy zrzut tego, co widać w oknie.
- **📜 Zrzut całej strony** — wtyczka sama przewija stronę od góry do 16 000 pikseli CSS i skleja jeden wysoki obraz (przyklejone nagłówki pojawiają się tylko raz).
- **✂ Zrzut zaznaczonego fragmentu** — kursor zmienia się w celownik; przeciągnij prostokąt po stronie. Klawisz `Esc` anuluje.

Po każdym zrzucie otwiera się **edytor adnotacji** w nowej karcie.

> Uwaga: stron wewnętrznych przeglądarki (`chrome://…`, Chrome Web Store) nie da się przechwycić — przyciski będą wyszarzone.

## 4. Edytor adnotacji

Czarna maska na dowolnej części karteczki wyklucza jej treść z nowych eksportów. Cofnięcie maski przywraca tekst. Szkic go zachowuje. Osobno sprawdź mozaikę, opisy i starsze pliki.

Gdy wysokość strony przekracza 16 000 pikseli CSS, zobaczysz wysokość zrzutu i całej strony. Ostrzeżenie pozostaje w szkicu, podglądzie i raporcie. Potwierdź zapis lub przewiń stronę i zrób osobny zrzut brakującego obszaru.

Podgląd i czytnik ZIP pokazują oba obrazy obok siebie z podpisami. Dla jednakowych wymiarów wybierz Porównaj suwakiem. Przeciągnij suwak lub użyj strzałek. Porównanie nie zmienia eksportowanych obrazów.

Po zapisaniu ZIP wybierz Zapisz kolejny ZIP, aby ponownie pobrać sprawdzoną paczkę. Opcja Osobne pliki zapisuje PNG i JSON. Kopiowanie i e-mail korzystają z zapisanego załącznika.

Wybierz Dopasuj, 100% lub 200%. Włącz Przesuń i przeciągnij obraz albo przytrzymaj środkowy przycisk myszy. Każdy obraz zachowuje własny widok. Powiększenie nie zmienia pikseli w eksporcie.

Po zapisie użyj opcji Kopiuj raport lub Wyślij raport e-mailem. Zapisz nową kopię tworzy kolejny zestaw. Zmiana raportu lub brak pobranego pliku wymaga ponownego eksportu.

Gdy inna karta zmieni szkic, możesz wczytać najnowszą wersję, kontynuować edycję albo zapisać osobny szkic. Starsza karta nie zastąpi ani nie usunie nowszej wersji.

W edytorze dodaj drugi obraz z dysku. Wybierz kolejno oba obrazy i osobno nałóż adnotacje oraz maski. Dodaj podpisy, odwróć kolejność lub usuń aktywny obraz. Sprawdź oba obrazy w podglądzie. Para ma wspólny projekt i jeden raport JSON.

W sekcji Lokalne szkice wybierz 24 godziny lub siedem dni i kliknij Zapisz szkic. Wznów lub usuń szkic w oknie rozszerzenia. Szkice zachowują lokalnie piksele pod maskami. Otwarcie okna rozszerzenia usuwa wygasłe szkice z wyjątkiem otwartych. Eksport usuwa szkic, chyba że jest otwarty w innym edytorze lub zmieniła się zapisana wersja.

Jeśli zapis JSON lub historii się nie powiedzie, ponów próbę w tym samym edytorze. Rozszerzenie użyje dostępnych plików, jeśli treść się nie zmieniła. Edycja tworzy nowy eksport. Poprzednie pliki pozostają na dysku.

Chrome ostrzega przed zamknięciem lub odświeżeniem zmienionego zgłoszenia. Pozostań na stronie, aby dokończyć edycję. Cofnięcie zmian lub zapis usuwa ostrzeżenie. Ostrzeżenie nie chroni przed awarią przeglądarki.

Wybierz narzędzie zaznaczania i kliknij dwukrotnie tekst lub notatkę albo zaznacz jeden element i naciśnij Enter. Tekst zatwierdź klawiszem Enter, notatkę przez Ctrl/Cmd+Enter. Esc anuluje zmianę. Cofnij przywraca całą poprzednią treść.

![Edytor adnotacji z przykładowymi oznaczeniami](images/editor.png)

Narzędzia (pasek po prawej):

| Narzędzie | Działanie |
|---|---|
| **Zaznacz** | Kliknij adnotację, aby ją zaznaczyć; przeciągnij, aby przesunąć; `Delete` usuwa. |
| **Marker** | Odręczne rysowanie. |
| **Prostokąt / Elipsa** | Ramka wokół istotnego elementu. |
| **Strzałka** | Wskazanie miejsca problemu. |
| **Tekst** | Kliknij na obrazie, wpisz treść, zatwierdź `Enter` (`Esc` anuluje). |
| **Karteczka** | Żółta notatka na komentarz o długości zdania lub dwóch. `Enter` łamie wiersz, `Ctrl+Enter` dodaje karteczkę (`Esc` anuluje). Karteczki są numerowane na obrazie, a ich numer i treść trafiają też do pliku `.json` i do maila — deweloper może je zacytować, zamiast przepisywać ze zrzutu. |
| **Znacznik kroku** | Każde kliknięcie stawia kółko z kolejnym numerem (1, 2, 3…) — idealne do instrukcji „krok po kroku". |
| **Zasłoń** | Przeciągnij czarny prostokąt po poufnych danych. Zostaw mały margines. Prostokąt zasłania wszystkie warstwy obrazu w PNG i miniaturze historii. |
| **Anonimizuj (mozaika)** | Zamień fragment na mozaikę. Niektóre szczegóły mogą pozostać rozpoznawalne. |
| **Kadruj** | Przeciągnij prostokąt i kliknij „Zastosuj kadr". |

### Wyrównywanie adnotacji

Wybierz **Zaznacz**, kliknij adnotację, a kolejne dodawaj lub usuwaj z zaznaczenia przez **Ctrl+kliknięcie** lub **⌘+kliknięcie**. Wyrównaj krawędzie lub środki w obrębie zaznaczenia. Przeciągnij dowolny zaznaczony obiekt, aby przesunąć całą grupę. Delete usuwa zaznaczone obiekty, a Esc usuwa zaznaczenie. Każdą operację można cofnąć jednym kliknięciem. Zasłony i mozaiki pozostają osobno.

Zaznacz co najmniej trzy numerowane znaczniki bez innych kształtów. **Równy rząd** rozstawia ich środki w równych odstępach od lewej do prawej, a **Równa kolumna** od góry do dołu. Linia przechodzi w połowie odległości między skrajnymi środkami na drugiej osi. Skrajne pozycje na wybranej osi i numery pozostają bez zmian. Cofnij przywraca poprzedni układ.

![Trzy zaznaczone znaczniki i przyciski wyrównywania](images/group-alignment.png)

Wybierz **Zaznacz** i włącz **Przyciągaj do prowadnic**. Przesuń znacznik, tekst lub kształt w pobliże innej adnotacji albo krawędzi obrazu. Różowe linie wskazują wyrównane krawędzie i środki. Przytrzymaj **Shift**, aby przesuwać swobodnie. Żeby zachować tę pozycję, puść przycisk myszy przed zwolnieniem klawisza Shift.

![Wyrównywanie znaczników kroków podczas przeciągania](images/alignment-guides.png)

Na każdym nowym zrzucie przyciąganie jest domyślnie wyłączone. Prowadnice nie trafiają do PNG. Czarne zasłony i mozaikę zawsze przesuwasz swobodnie.

### Wygląd i udostępnianie

Wybierz **Tekst** lub **Znacznik kroku**, aby ustawić rozmiar tekstu lub średnicę kółka w pikselach obrazu. Oba narzędzia korzystają ze wspólnego kroju pisma i opcjonalnego kontrastowego obrysu. Dla prostokąta, elipsy i strzałki możesz wybrać linię ciągłą, kreskowaną lub kropkowaną. Zmiany dotyczą kolejnych adnotacji na bieżącym zrzucie.

Aby używać tego samego stylu na kolejnych zrzutach, w ustawieniach otwórz zakładkę projektu i zaznacz **Ustaw własny styl adnotacji dla tego projektu**. Wybierz domyślny wygląd i kliknij **Zapisz ustawienia**. Eksport profilu zawiera te ustawienia.

Przyciski **Cofnij / Ponów** (`Ctrl+Z` / `Ctrl+Y`) przywracają wcześniejsze adnotacje. **Nanieś ścieżkę kliknięć** dodaje pomarańczowe znaczniki w miejscach kliknięć sprzed zrzutu.

Otwórz **Podgląd eksportu**, aby sprawdzić PNG i JSON. Kliknij obraz, aby obejrzeć go w pełnym rozmiarze. Wybierz **Wróć do edycji**, aby nanieść poprawki. Czarny prostokąt zasłania tylko obraz. Treść zasłoniętej karteczki pozostaje w raporcie. Sprawdź tytuł, notatki, opis i błędy.

Aby pominąć części adresu od `?` i `#`, zaznacz **Usuń parametry i fragmenty z adresów strony i źródeł błędów** przed otwarciem podglądu. Wybór dotyczy bieżącego raportu, Markdown, wiadomości e-mail i historii. Pola tekstowe i widok strony pozostają bez zmian.

![Podgląd obrazu i raportu](images/export-preview.png)

Wybierz sposób zapisu w podglądzie lub bezpośrednio w edytorze.

- **💾 Zapisz** — plik PNG + plik `.json` z metadanymi lądują w `Pobrane/<podfolder>/` z timestampem w nazwie (np. `UsrHelper_2026-07-17_14-32-05.png`);
- **✉ Zapisz + Email** — dodatkowo otwiera się nowa wiadomość w Twoim programie pocztowym z adresatami, tematem i opisem. **Załącznik musisz dodać ręcznie** — wtyczka pokazuje dokładną ścieżkę zapisanego pliku.
- **📋 Zapisz + Kopiuj** kopiuje raport w formacie Markdown. Najpierw wklej tekst. Następnie w potwierdzeniu zapisu kliknij **Kopiuj obraz**, aby skopiować zapisany PNG. Jeśli Chrome odmówi, załącz pobrany PNG ręcznie. Po zmianach zapisz ponownie, aby skopiować nowy obraz.

![Potwierdzenie zapisu z podpowiedzią o załączniku](images/editor-saved.png)

## 5. Nagrywanie screencastów

W sekcji klipów bez raportu wybierz Utwórz raport. Wskaż projekt i sprawdź oryginalne numery części oraz odbiorców. Opisz zdarzenie i potwierdź ewentualne braki. Zapis tworzy raport JSON tylko dla dostępnych klipów. Utraconego filmu ani poprzednich odpowiedzi nie można przywrócić.

Zatrzymaj lokalny WebM, opcjonalnie dodaj czas i wybierz Opisz zatrzymaną klatkę. Wskaż projekt. Eksport początkowo pomija dane zgłaszającego. Zakryj widoczne dane osobowe, w tym obraz kamery. Film pozostaje oddzielnym plikiem.

Otwórz JSON nagrania i wybierz dowolną część, również bez znaczników. Sprawdź nazwę, wskaż lokalny plik WebM i włącz odtwarzanie. Zmiana części zamyka poprzedni plik.

Otwórz JSON nagrania, zaznacz znacznik i wybierz właściwy klip WebM. Sprawdź nazwę, zanim potwierdzisz plik po zmianie nazwy. Przejście do znacznika pozostawia nagranie wstrzymane. Jeśli przewijanie jest niedostępne, użyj podanego czasu i przycisków odtwarzacza.

Wybierz Oznacz moment w rejestratorze lub oknie rozszerzenia podczas nagrywania. Po zatrzymaniu opisz lub usuń znaczniki. Raport podaje czas całkowity, plik i czas w danej części. Pauzy są pomijane.

Podczas zapisu raportu wszystkie trzy przyciski zapisu są zablokowane. Udostępnianie niezmienionego raportu korzysta z istniejącego JSON. Zmień opis, aby utworzyć nową wersję.

Wycisz mikrofon lub przywróć jego dźwięk w rejestratorze albo oknie rozszerzenia, również podczas pauzy. Wyciszenie mikrofonu nie wycisza karty. Przycisk nie włącza pominiętego ani odłączonego mikrofonu.

Kliknij **🎥 Nagraj screencast** w popupie. Otworzy się panel nagrywania:

![Panel przed nagraniem — wskaźnik mikrofonu i dymek kamerki](images/recorder-setup.png)

1. **Sprawdź mikrofon.** Powiedz kilka słów i obserwuj zielony pasek. Wyłącz **Użyj mikrofonu**, aby pominąć komentarz. Gdy Chrome czeka na zgodę, możesz wybrać **Kontynuuj bez mikrofonu**.

   Przed rozpoczęciem zaznacz **Nagraj dźwięk udostępnianej karty**. W oknie Chrome wybierz kartę i udostępnij jej dźwięk. Pozostaw **Użyj mikrofonu**, aby dodać komentarz, albo wyłącz tę opcję, aby nagrać samą kartę. Użyj słuchawek, aby uniknąć echa. W nowym rejestratorze nagrywanie dźwięku karty jest domyślnie wyłączone. Dźwięk okien i systemu nie jest nagrywany.
2. Opcjonalnie włącz **dymek z kamerką** (Twój obraz w kółku, styl Loom). Chrome raz zapyta o dostęp do kamery.
3. Kliknij **Rozpocznij nagrywanie**. Aby nagrać dźwięk karty, wybierz **kartę Chrome** i udostępnij jej dźwięk. W pozostałych przypadkach wybierz kartę, okno lub cały ekran.
4. **Odliczanie 3-2-1** widać w panelu nagrywania; gdy udostępniasz kartę (lub okno Chrome), pojawia się ono także na tej stronie. Nigdy nie trafia do filmu. Potem nagranie startuje — możesz swobodnie przełączać się na inne karty i aplikacje.

![Odliczanie na nagrywanej stronie, z działającym na żywo dymkiem kamerki](images/recording-countdown.png)

**Dymek z kamerką** działa na żywo na samej stronie: pojawia się razem z odliczaniem na nagrywanej stronie (udostępniona karta — ta karta; okno — aktywna karta w tym oknie; cały ekran — karta, na którą właśnie patrzysz) i trafia do filmu dokładnie tam, gdzie go widzisz. Przeciągnij go w dowolne miejsce, przed startem nagrania i w jego trakcie; zapamiętuje swoje miejsce na kolejne nagrania i zostaje na nim po odświeżeniu strony. Po zakończeniu nagrania dymek znika, a kamera się wyłącza.

Niektóre strony nie mogą pokazać dymka: strony wewnętrzne przeglądarki (`chrome://…`, Chrome Web Store), panel nagrywania oraz serwisy, które zabraniają kamery w osadzonych ramkach, np. Facebook i Instagram (dymek pokazuje wtedy „Ta strona blokuje tu kamerę” i znika). Tam kamera jest **wtapiana w film** w miejscu dymka, a panel nagrywania pokazuje o tym informację. Na takich stronach nie widzisz siebie, ale jesteś w nagraniu. Po powrocie na zwykłą stronę dymek na żywo wraca.

![Panel podczas nagrywania — licznik czasu i numer klipu](images/recorder-recording.png)

Podczas nagrania na stronach widoczne są: **żółte kręgi** przy kliknięciach (niebieskie dla prawego przycisku), **podpisy klawiszy** (np. `Ctrl + S` — zwykłe pisanie nie jest pokazywane, prywatność!) oraz dymek kamerki, jeśli go włączono. Samo nagranie ma też **zegar** w rogu (wypalony w klatkach, nie rysowany na stronie):

![Strona podczas nagrywania — dymek kamerki, ripple kliknięcia i podpis klawisza](images/recording-overlay.png)

Podczas nagrywania ikona wtyczki na pasku narzędzi pokazuje migającą czerwoną plakietkę **REC** (szarą i stałą podczas pauzy). Kliknij ikonę, aby zobaczyć upływający czas oraz **wstrzymać / wznowić** (zatrzymuje zegar i nagranie) albo **zatrzymać nagrywanie** prosto z popupu — nie musisz wracać do karty nagrywania; po zakończeniu karta nagrywania wraca na wierzch.

![Popup podczas nagrywania — upływający czas, Pauza i Zatrzymaj nagrywanie](images/popup-recording.png)

**⏹ Zatrzymaj i zapisz** kończy sesję. Nagranie dzieli się automatycznie na **samodzielne klipy** (domyślnie po 5 minut, limit całości 30 minut — konfigurowalne w profilu). Każdy klip to osobny plik `.webm` (`…_part-01.webm`, `…_part-02.webm`).

![Panel po nagraniu — lista klipów i opis](images/recorder-done.png)

Zostaw kartę rejestratora otwartą do zakończenia zapisu wszystkich klipów. Dopiero wtedy możesz zapisać, skopiować lub wysłać raport. Jeśli zapis się nie uda, kliknij **Ponów**, aby zapisać tylko brakujące klipy.

Po zatrzymaniu dopisz opis i kliknij **💾 Zapisz** (metadane `.json`), **✉ Zapisz + Email** albo **📋 Zapisz + Kopiuj**, żeby zgłoszenie trafiło do schowka jako Markdown.

Jeśli karta nagrywania zamknie się przed zapisaniem raportu, otwórz **Klipy bez raportu** w oknie rozszerzenia. Rozwiń sesję i wybierz **Pokaż plik**, aby znaleźć ukończony klip. Po usunięciu pliku Chrome może potrzebować kilku sekund, aby oznaczyć klip jako niedostępny. Wyczyszczenie historii pobierania również wyłącza opcję **Pokaż plik**. **Usuń z listy** pozostawia pliki na dysku. Lista obejmuje do 20 sesji. Nie można odzyskać niedokończonego klipu ani wznowić nagrywania.

## 6. Historia i profile projektów

W kolejnym zgłoszeniu otwórz Ponowny test. Wybierz pierwotne zgłoszenie z tego samego projektu, sprawdź daty, wersje i nazwy plików, a następnie zapisz wynik. Usuń powiązanie, aby zamienić role. Kopia porównania zawiera widoczne szczegóły i wynik. Usunięcie dowolnego wpisu usuwa powiązanie.

W pełnej historii wpisz numer zgłoszenia, np. QA-217, i zapisz go. Wyszukaj numer i wybierz projekt. Aby usunąć powiązanie, wyczyść pole i zapisz. Numer pozostaje na urządzeniu do usunięcia wpisu. Nie zmienia wiadomości ani załączników.

Okno rozszerzenia pokazuje pięć ostatnich zgłoszeń, a pełna historia przechowuje do dwudziestu. Nowe zgłoszenia wyszukasz po wersji aplikacji zapisanej lokalnie po weryfikacji. Filtry tekstu, projektu, typu i daty działają łącznie. Sprawdź liczbę wyników lub wyczyść filtry.

Po wznowieniu starszego szkicu lub zmianie projektu sprawdź klienta i pola. Wyłączone odpowiedzi pozostają w szkicu i wracają po włączeniu pola. Eksport je pomija.

Przy zapisie szkicu możesz podać etykietę. Okno rozszerzenia pokazuje do trzech szkiców. Wszystkie szkice otwiera listę z projektami, czasem edycji, terminem ważności i stanem edytora. Etykiety pozostają na urządzeniu.

Sprawdź projekt i adresy w oknie potwierdzenia. Anulowanie zachowuje pliki bez otwierania poczty. Po wznowieniu tego samego projektu odpowiedzi na aktywne pytania pozostają w szkicu.

W ustawieniach projektu włącz wagę błędu, powtarzalność lub wersję aplikacji i zapisz ustawienia. Wypełnij potrzebne pola przy zrzucie lub nagraniu. Puste pola są pomijane. Profil udostępnia wybór pól bez odpowiedzi.

W oknie rozszerzenia wybierz Wszystkie zgłoszenia. Przeszukaj do 20 lokalnych wpisów według tekstu, nazwy pliku, projektu, typu lub daty lokalnej. Wpisy bez przypisanego projektu znajdziesz w osobnej grupie. Usunięcie wpisu pozostawia pobrane pliki na dysku.

Po zapisie sprawdź nazwy i rozmiary plików. W historii rozwiń Załączniki, aby zobaczyć PNG, części nagrania i JSON. Przycisk Pokaż plik otwiera jego lokalizację. Gdy Chrome utraci wpis o pobraniu, wyszukaj plik po nazwie.

Popup pokazuje **ostatnie zgłoszenia** z miniaturami:

- **Pokaż plik** — otwiera menedżer plików z zaznaczonym plikiem;
- **Wyślij ponownie (skrót)** otwiera wiadomość ze skrótem zgłoszenia.

**Wyślij ponownie** korzysta z profilu przypisanego do raportu. Gdy brakuje projektu, wybierz go z listy. Przy starszych raportach lub po zmianie adresatów sprawdź pola Do i CC, a następnie kliknij **Otwórz szkic**. Wiadomość wysyłasz samodzielnie.

**Udostępnianie profili.** Przycisk **Eksportuj** zapisuje do pliku JSON otwartą zakładkę, w tym niezapisane zmiany i numer klienta w projekcie. Plik pomija ogólne dane zgłaszającego i historię raportów. Po wybraniu **Importuj profil…** sprawdź adresatów, numer i domeny. Kliknij **Dodaj ten profil**, a następnie **Zapisz ustawienia**. Import pozostawia profil domyślny bez zmian.

## 7. Co zawiera raport

W czytniku możesz pominąć zgłaszającego, stronę, dane urządzenia i przeglądarki, karteczki lub błędy konsoli. Sprawdź podsumowanie przed skopiowaniem lub wydrukiem. Oryginał, podpisy i piksele pozostają bez zmian. Otwarcie kolejnego raportu resetuje wybór.

Przed drukowaniem wybierz Podgląd wydruku w czytniku. Bezpośredni wydruk poza podglądem zawiera tylko instrukcję. Pomija lokalną nazwę klipu, przyciski odtwarzacza i pole kopiowania.

Otwórz oryginalny ZIP ze zrzutami w czytniku i wybierz Podgląd wydruku. Sprawdź tekst i obrazy, następnie wybierz Drukuj lub zapisz jako PDF. Długie obrazy zajmują kilka stron. Sam JSON zawiera nazwy plików. Nagrania pozostają osobno. Sprawdź nagłówki i stopki Chrome.

W ustawieniach projektu wpisz opcjonalny limit pojedynczego pliku lub sumy w MB. Przed wysłaniem lub skopiowaniem sprawdź nazwy, rozmiary i ostrzeżenia. Anulowanie zachowuje pliki. Limity nie trafiają do eksportu profilu i nie gwarantują dostarczenia.

Przed utworzeniem ZIP sprawdź limit pikseli. Przytnij duży obraz lub zapisz osobne pliki PNG. Gdy dane przekraczają limit czytnika, skróć opis lub zachowaj sprawdzone dane w osobnym pliku tekstowym.

W historii wybierz Otwórz raport JSON lub ZIP. Oryginalny ZIP UsrHelper do 40 MiB pokaże raport, obrazy PNG i podpisy w ustalonej kolejności. Z przepakowanego archiwum najpierw wypakuj report.json.

Długie wiadomości zachowują wersję aplikacji, dołączony numer klienta i końcowe nazwy załączników. Dla ZIP wskazują report.json wewnątrz archiwum. Gdy dane przekraczają limit odnośnika, skopiuj wiadomość ręcznie.

Czytnik sprawdza format raportu niezależnie od numeru wersji rozszerzenia. Nieobsługiwany format ma własny komunikat. Starszy czytnik może wymagać aktualizacji.

W podglądzie eksportu sprawdź raport i wykluczenia, a następnie wybierz Przygotuj ZIP. Przed zapisem sprawdź nazwy, rozmiar i JSON. Rozpakuj obrazy PNG, report.json oraz report.md lokalnie. Zapisz osobne pliki dla nagrań lub gdy obrazy przekraczają łącznie 32 MiB. Jeśli JSON przekracza 2 MiB, skróć raport lub zapisz kopię tekstową.

Ponowny e-mail korzysta ze skrótu w historii. Wybierz Otwórz raport JSON, aby odczytać plik do 2 MiB wraz z polami, podpisami, notatkami i znacznikami nagrania. Kopiuj jako Markdown umieszcza tekst w bloku kodu.

W podglądzie eksportu możesz pominąć dane zgłaszającego, tytuł i adres strony, kliknięcia lub błędy konsoli, jeśli są dostępne. Wybór obowiązuje dla tego zgłoszenia także po zamknięciu podglądu. Osobno sprawdź multimedia, własny tekst i pozostałe pola.

Każde zgłoszenie to komplet plików w `Pobrane/<podfolder>/`:

| Plik | Zawartość |
|---|---|
| `UsrHelper_<data>_<czas>.png` | Zrzut z adnotacjami i timestampem w rogu. |
| `UsrHelper_<data>_<czas>_part-NN.webm` | Klipy nagrania (z wypalonym zegarem; dymek kamerki jest tam, gdzie stał na stronie). |
| `UsrHelper_<data>_<czas>.json` | Opis, dane zgłaszającego, dokładny czas, adres i tytuł strony, środowisko (przeglądarka, system, architektura procesora, rozdzielczość), ostatnie błędy JavaScript, karteczki wraz z numerami, ścieżka kliknięć, lista plików. |

Timestamp jest w trzech miejscach: w nazwie pliku, widoczny na obrazie/nagraniu i w pliku `.json` — łatwo powiązać zgłoszenie z logami serwera.

## 8. Rozwiązywanie problemów (FAQ)

**Przyciski zrzutów są wyszarzone.** Jesteś na stronie wewnętrznej przeglądarki (`chrome://…`) lub w Chrome Web Store — tych stron nie można przechwytywać. Przejdź na zwykłą stronę.

**Nagranie nie ma dźwięku.** Sprawdź stan źródeł w rejestratorze lub oknie rozszerzenia. Sprawdź zgodę na dostęp do mikrofonu i jego wyciszenie. Jeśli brakuje dźwięku karty, ponów próbę i wybierz kartę Chrome z dźwiękiem lub wyłącz tę opcję. Po utracie źródła rozpocznij nowe nagranie.

**Nagranie zatrzymało się samo.** Osiągnąłeś maksymalny czas (domyślnie 30 min). Wszystkie klipy do tego momentu są zapisane. Limit zmienisz w ustawieniach profilu.

**Gdzie są moje pliki?** W folderze `Pobrane/<podfolder>/` (podfolder ustawiasz w profilu; domyślnie `UsrHelper`). Najszybciej: popup → **Pokaż plik**.

**Email otwiera się bez załącznika.** To ograniczenie mechanizmu `mailto:` — żaden program nie pozwala wtyczce samodzielnie dołączyć pliku. Wtyczka pokazuje dokładną ścieżkę; przeciągnij plik do wiadomości.

**Wkleiłem skopiowane zgłoszenie i nie ma zrzutu.** Do schowka trafia sam tekst. Markdown podaje nazwę zapisanego pliku — dołącz go albo przeciągnij do zgłoszenia, a system sam go wgra.

**Po wklejeniu widzę surowe znaki `|` zamiast tabeli.** Miejsce, w które wklejasz, nie renderuje Markdownu (część okien czatu i pól tekstowych tego nie robi). Zgłoszenie jest kompletne i czytelne; pole opisu w Jirze, na GitHubie i GitLabie wyświetli je poprawnie.

**Nic się nie skopiowało.** Chrome odmawia zapisu do schowka, gdy karta straci fokus. Wtyczka pokazuje wtedy zgłoszenie w polu tekstowym z zaznaczoną treścią — naciśnij `Ctrl+C` (`Cmd+C`) i skopiuj ręcznie. Pliki i tak są już zapisane.

**Czy mozaika wystarczy do ukrycia poufnych danych?** Po rozmyciu część szczegółów może być rozpoznawalna. Przed udostępnieniem użyj narzędzia Zasłoń lub wykadruj poufne informacje poza obraz. Sprawdź osobno zrzut i treść raportu.

---

*UsrHelper · [github.com/AmigoUK/UsrHelper](https://github.com/AmigoUK/UsrHelper) · Project & Development: Tomasz 'Amigo' Lewandowski · [dev@attv.uk](mailto:dev@attv.uk) · [www.attv.uk](https://www.attv.uk)*
