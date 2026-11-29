document.addEventListener("DOMContentLoaded", function () {
    const chatMessages = document.getElementById("chatMessages");
    const userInput = document.getElementById("userInput");
    const sendButton = document.getElementById("sendButton");
    const clearButton = document.getElementById("clearButton");
    const newChatButton = document.getElementById("newChatButton");
    const conversationHistory = document.getElementById("conversationHistory");

    if (!chatMessages || !userInput || !sendButton || !clearButton) {
        console.error("LaptopGPT: Required elements missing.");
        return;
    }

    let conversation = [];
    let savedChats = [];
    let currentChatId = null;
    let showingArchived = false;
    let lastUserMessage = "";
    let isSending = false;

    const STORAGE_KEY = "LaptopGPT_saved_chats";
    const welcomeMessage = "Hello! 👋 Welcome to LaptopGPT. I'm your personal laptop expert. Ask me about laptop recommendations, processors, gaming, upgrades or troubleshooting.";

    const blueColors = ["#073B78", "#0756A9", "#0877E8", "#168CFF", "#00AAFF", "#75D5FF"];

    // Interface enhancements
    const enhancementStyle = document.createElement("style");
    enhancementStyle.textContent = `
        .history-item-row {
            display:flex; align-items:center; gap:5px; position:relative;
            margin:5px 0; width:100%;
        }
        .history-item {
            flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis;
            white-space:nowrap; text-align:left; padding:10px;
            border-radius:8px; border:1px solid transparent;
            background:transparent; color:#B8CBE5; cursor:pointer;
        }
        .history-item:hover,.history-item.active {
            background:rgba(22,140,255,.10);
            border-color:rgba(22,140,255,.25);color:#fff;
        }
        .history-pin { color:#75D5FF; font-size:12px; margin-right:5px; }
        .history-actions-button {
            flex-shrink:0;width:34px;height:34px;border-radius:8px;
            border:1px solid transparent;background:transparent;
            color:#8BA9CC;cursor:pointer;font-size:19px;
        }
        .history-actions-button:hover {background:rgba(22,140,255,.12);color:white}
        .history-menu {
            position:absolute;right:0;top:38px;z-index:1000;width:160px;
            background:#101C2D;border:1px solid rgba(22,140,255,.3);
            border-radius:10px;padding:5px;box-shadow:0 10px 30px rgba(0,0,0,.4);
        }
        .history-menu button {
            display:block;width:100%;padding:10px;border:none;
            background:transparent;color:#DCEBFF;text-align:left;
            border-radius:6px;cursor:pointer;
        }
        .history-menu button:hover {background:rgba(22,140,255,.15)}
        .history-menu .delete-action {color:#FF8585}

        .history-search {
            width:100%;box-sizing:border-box;padding:9px 11px;
            margin:8px 0;background:#0D1726;color:#DCEBFF;
            border:1px solid rgba(22,140,255,.25);border-radius:9px;
            outline:none;
        }
        .history-search:focus {border-color:#168CFF;box-shadow:0 0 8px rgba(22,140,255,.15)}
        .history-search::placeholder {color:#7794B7}

        .typing-indicator {
            display:flex;align-items:center;gap:6px;
            padding:14px 18px;margin:12px 0;
            background:#101C2D;border:1px solid rgba(22,140,255,.25);
            border-left:3px solid #168CFF;border-radius:12px;
            width:fit-content;color:#9CB9DC;font-size:13px;
        }
        .typing-dots {display:flex;gap:4px;margin-left:4px}
        .typing-dots span {
            width:6px;height:6px;background:#168CFF;border-radius:50%;
            animation:laptopGPTDot 1.2s infinite ease-in-out;
        }
        .typing-dots span:nth-child(2){animation-delay:.15s}
        .typing-dots span:nth-child(3){animation-delay:.3s}
        @keyframes laptopGPTDot {
            0%,80%,100%{transform:translateY(0);opacity:.45}
            40%{transform:translateY(-5px);opacity:1}
        }

        .message-tools {
            display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;
        }
        .message-tools button {
            background:#101C2D;color:#9CCBFF;
            border:1px solid rgba(22,140,255,.25);
            padding:6px 10px;border-radius:8px;
            cursor:pointer;font-size:12px;transition:.2s;
        }
        .message-tools button:hover {
            background:rgba(22,140,255,.15);color:white;
            border-color:#168CFF;
        }
        .message-tools button:disabled {opacity:.5;cursor:not-allowed}

        .history-toolbar {
            display:flex;justify-content:space-between;align-items:center;
            gap:8px;margin:8px 0;
        }
        .history-toolbar button {
            background:transparent;border:1px solid rgba(22,140,255,.25);
            color:#75D5FF;padding:6px 10px;border-radius:8px;
            cursor:pointer;font-size:12px;
        }
        .history-toolbar button:hover {background:rgba(22,140,255,.12)}
    `;
    document.head.appendChild(enhancementStyle);

    // Add history search
    let historySearch = null;
    if (conversationHistory) {
        historySearch = document.createElement("input");
        historySearch.type = "search";
        historySearch.className = "history-search";
        historySearch.placeholder = "⌕ Search conversations...";
        historySearch.setAttribute("aria-label", "Search conversations");
        conversationHistory.parentNode.insertBefore(historySearch, conversationHistory);

        historySearch.addEventListener("input", renderHistory);
    }

    // Archive toggle
    let archiveToggle = null;
    if (conversationHistory) {
        archiveToggle = document.createElement("button");
        archiveToggle.type = "button";
        archiveToggle.textContent = "View Archived";
        archiveToggle.style.cssText = `
            background:transparent;border:1px solid rgba(22,140,255,.25);
            color:#75D5FF;padding:7px 10px;border-radius:8px;
            cursor:pointer;margin:8px 0;font-size:12px;
        `;
        conversationHistory.parentNode.insertBefore(archiveToggle, historySearch);

        archiveToggle.addEventListener("click", function () {
            showingArchived = !showingArchived;
            archiveToggle.textContent = showingArchived ? "← Back to Recent" : "View Archived";
            renderHistory();
        });
    }

    // Storage
    function loadSavedChats() {
        try {
            savedChats = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        } catch (e) {
            savedChats = [];
        }
    }

    function saveChats() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
    }

    // Load libraries
    function loadLibrary(url, globalName) {
        return new Promise((resolve, reject) => {
            if (window[globalName]) return resolve();

            const script = document.createElement("script");
            script.src = url;
            script.onload = resolve;
            script.onerror = () => reject(new Error(globalName + " library could not load."));
            document.head.appendChild(script);
        });
    }

    function loadMarkdown() {
        return loadLibrary("https://cdn.jsdelivr.net/npm/marked/marked.min.js", "marked");
    }

    function loadChartJS() {
        return loadLibrary("https://cdn.jsdelivr.net/npm/chart.js", "Chart");
    }

    // Charts
    async function addChart(container, chartData) {
        if (!chartData) return;

        try {
            await loadChartJS();

            const chartContainer = document.createElement("div");
            chartContainer.className = "chart-container";
            chartContainer.style.cssText = "width:100%;max-width:650px;height:350px;margin-top:20px;position:relative;";

            const canvas = document.createElement("canvas");
            chartContainer.appendChild(canvas);
            container.appendChild(chartContainer);

            const type = chartData.type;
            const datasets = chartData.datasets || [];

            const chartDatasets = datasets.map((dataset, index) => ({
                label: dataset.label || "Data",
                data: dataset.data,
                backgroundColor: type === "pie" || type === "doughnut"
                    ? blueColors
                    : blueColors[index % blueColors.length],
                borderColor: type === "pie" || type === "doughnut"
                    ? "#050810"
                    : blueColors[(index + 2) % blueColors.length],
                borderWidth: 2,
                borderRadius: type === "bar" ? 6 : 0,
                tension: 0.35,
                fill: false
            }));

            const isCircular = type === "pie" || type === "doughnut";

            new Chart(canvas, {
                type,
                data: {labels: chartData.labels, datasets: chartDatasets},
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        title: {
                            display: true,
                            text: chartData.title || "Laptop Data",
                            color: "#75D5FF",
                            font: {size:17,weight:"bold"}
                        },
                        legend: {display:true,labels:{color:"#DCEBFF"}}
                    },
                    scales: isCircular ? {} : {
                        x: {ticks:{color:"#DCEBFF"},grid:{color:"rgba(100,160,255,.12)"}},
                        y: {beginAtZero:true,ticks:{color:"#DCEBFF"},grid:{color:"rgba(100,160,255,.12)"}}
                    }
                }
            });
        } catch (error) {
            console.error("Chart error:", error);
            const errorText = document.createElement("p");
            errorText.textContent = "Unable to display this chart.";
            container.appendChild(errorText);
        }
    }

    // Message display
    async function addMessage(message, sender, chartData = null, addTools = true) {
        const messageDiv = document.createElement("div");
        messageDiv.classList.add("message", sender === "user" ? "user-message" : "bot-message");

        const name = document.createElement("strong");
        name.textContent = sender === "user" ? "You" : "LaptopGPT";

        const text = document.createElement("div");
        text.classList.add("message-content");

        if (sender === "bot") {
            try {
                await loadMarkdown();

                const cleanedMessage = message.replace(/\\(?=[#*_])/g, "");
                const safeMessage = cleanedMessage.replace(/[&<>"]/g, character => ({
                    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"
                })[character]);

                text.innerHTML = window.marked.parse(safeMessage, {gfm:true,breaks:true});
            } catch (error) {
                console.error("Markdown formatting error:", error);
                text.textContent = message;
            }
        } else {
            text.textContent = message;
        }

        messageDiv.appendChild(name);
        messageDiv.appendChild(text);
        chatMessages.appendChild(messageDiv);

        if (sender === "bot" && chartData) {
            await addChart(messageDiv, chartData);
        }

        if (sender === "bot" && addTools && message !== welcomeMessage) {
            addMessageTools(messageDiv, message);
        }

        chatMessages.scrollTop = chatMessages.scrollHeight;
        return messageDiv;
    }

    // Copy and regenerate controls
    function addMessageTools(messageDiv, message) {
        const tools = document.createElement("div");
        tools.className = "message-tools";

        const copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.textContent = "⧉ Copy";

        copyButton.addEventListener("click", async function () {
            try {
                await navigator.clipboard.writeText(message);
                copyButton.textContent = "✓ Copied";
            } catch (error) {
                const textarea = document.createElement("textarea");
                textarea.value = message;
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand("copy");
                textarea.remove();
                copyButton.textContent = "✓ Copied";
            }

            setTimeout(() => copyButton.textContent = "⧉ Copy", 1500);
        });

        tools.appendChild(copyButton);

        // Regenerate only on the latest assistant response
        if (messageDiv === chatMessages.lastElementChild) {
            const regenerateButton = document.createElement("button");
            regenerateButton.type = "button";
            regenerateButton.textContent = "↻ Regenerate";

            regenerateButton.addEventListener("click", regenerateLastResponse);
            tools.appendChild(regenerateButton);
        }

        messageDiv.appendChild(tools);
    }

    // Typing indicator
    function showTypingIndicator() {
        const indicator = document.createElement("div");
        indicator.className = "typing-indicator";
        indicator.id = "laptopGPTTyping";

        indicator.innerHTML = `
            <span>LaptopGPT is thinking</span>
            <span class="typing-dots">
                <span></span><span></span><span></span>
            </span>
        `;

        chatMessages.appendChild(indicator);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function removeTypingIndicator() {
        const indicator = document.getElementById("laptopGPTTyping");
        if (indicator) indicator.remove();
    }

    // Save current chat
    function saveCurrentChat() {
        if (!currentChatId || conversation.length === 0) return;

        let chat = savedChats.find(c => c.id === currentChatId);

        if (!chat) {
            const firstUserMessage = conversation.find(m => m.sender === "user");
            chat = {
                id: currentChatId,
                title: firstUserMessage ? firstUserMessage.text.substring(0,45) : "New Conversation",
                messages: [],
                pinned: false,
                archived: false
            };
            savedChats.unshift(chat);
        }

        chat.messages = conversation.map(message => ({
            sender: message.sender,
            text: message.text,
            chart: message.chart || null
        }));

        saveChats();
        renderHistory();
    }

    // Create new chat
    function createNewChat() {
        currentChatId = Date.now().toString() + Math.random().toString(36).slice(2);
        conversation = [];
        lastUserMessage = "";
        chatMessages.innerHTML = "";
        userInput.value = "";
        addMessage(welcomeMessage, "bot", null, false);
        renderHistory();
    }

    // Export conversation
    function exportChat(chat) {
        const content = chat.messages.map(m =>
            (m.sender === "user" ? "You" : "LaptopGPT") + ":\n" + m.text
        ).join("\n\n");

        const blob = new Blob([content], {type:"text/plain;charset=utf-8"});
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = (chat.title || "LaptopGPT conversation")
            .replace(/[\\/:*?"<>|]/g, "_") + ".txt";

        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function exportCurrentChat() {
        if (!conversation.length) {
            alert("There is no conversation to export yet.");
            return;
        }

        const chat = {
            title: savedChats.find(c => c.id === currentChatId)?.title || "LaptopGPT conversation",
            messages: conversation
        };

        exportChat(chat);
    }

    // Render history
    function renderHistory() {
        if (!conversationHistory) return;

        conversationHistory.innerHTML = "";

        const searchTerm = historySearch ? historySearch.value.toLowerCase().trim() : "";

        let filteredChats = savedChats.filter(chat => showingArchived
            ? chat.archived
            : !chat.archived
        );

        if (searchTerm) {
            filteredChats = filteredChats.filter(chat =>
                chat.title.toLowerCase().includes(searchTerm) ||
                chat.messages.some(m => m.text.toLowerCase().includes(searchTerm))
            );
        }

        if (!showingArchived) {
            filteredChats.sort((a,b) =>
                Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
            );
        }

        if (!filteredChats.length) {
            const emptyMessage = document.createElement("div");
            emptyMessage.className = "history-empty";
            emptyMessage.textContent = showingArchived
                ? "No archived conversations."
                : "Your conversations will appear here.";
            conversationHistory.appendChild(emptyMessage);
            return;
        }

        filteredChats.forEach(chat => {
            const row = document.createElement("div");
            row.className = "history-item-row";

            const chatButton = document.createElement("button");
            chatButton.type = "button";
            chatButton.className = "history-item";
            chatButton.title = chat.title;

            if (chat.id === currentChatId) chatButton.classList.add("active");

            if (chat.pinned && !showingArchived) {
                const pin = document.createElement("span");
                pin.className = "history-pin";
                pin.textContent = "📌";
                chatButton.appendChild(pin);
            }

            const titleSpan = document.createElement("span");
            titleSpan.textContent = chat.title;
            chatButton.appendChild(titleSpan);

            chatButton.addEventListener("click", () => openChat(chat.id));
            row.appendChild(chatButton);

            const menuButton = document.createElement("button");
            menuButton.type = "button";
            menuButton.className = "history-actions-button";
            menuButton.textContent = "⋯";
            menuButton.title = "Conversation options";
            row.appendChild(menuButton);

            menuButton.addEventListener("click", function (event) {
                event.stopPropagation();

                document.querySelectorAll(".history-menu").forEach(m => m.remove());

                const menu = document.createElement("div");
                menu.className = "history-menu";

                function addMenuButton(label, action, extraClass = "") {
                    const button = document.createElement("button");
                    button.textContent = label;
                    if (extraClass) button.className = extraClass;
                    button.addEventListener("click", action);
                    menu.appendChild(button);
                }

                addMenuButton(chat.pinned ? "📌 Unpin chat" : "📌 Pin chat", function () {
                    chat.pinned = !chat.pinned;
                    saveChats();
                    renderHistory();
                });

                addMenuButton("↗ Share", async function () {
                    const shareText = chat.messages.map(m =>
                        (m.sender === "user" ? "You" : "LaptopGPT") + ":\n" + m.text
                    ).join("\n\n");

                    try {
                        await navigator.clipboard.writeText(shareText);
                        alert("Conversation copied to clipboard!");
                    } catch (error) {
                        const textarea = document.createElement("textarea");
                        textarea.value = shareText;
                        document.body.appendChild(textarea);
                        textarea.select();
                        document.execCommand("copy");
                        textarea.remove();
                        alert("Conversation copied to clipboard!");
                    }
                    menu.remove();
                });

                addMenuButton("⬇ Export chat", function () {
                    exportChat(chat);
                    menu.remove();
                });

                addMenuButton(chat.archived ? "↩ Unarchive" : "📁 Archive", function () {
                    chat.archived = !chat.archived;

                    if (chat.archived && currentChatId === chat.id) {
                        currentChatId = null;
                        conversation = [];
                        chatMessages.innerHTML = "";
                        addMessage(welcomeMessage, "bot", null, false);
                    }

                    saveChats();
                    renderHistory();
                });

                addMenuButton("🗑 Delete", function () {
                    if (!confirm("Delete this conversation permanently?")) return;

                    savedChats = savedChats.filter(c => c.id !== chat.id);

                    if (currentChatId === chat.id) {
                        currentChatId = null;
                        conversation = [];
                        chatMessages.innerHTML = "";
                        addMessage(welcomeMessage, "bot", null, false);
                    }

                    saveChats();
                    renderHistory();
                }, "delete-action");

                row.appendChild(menu);
            });

            conversationHistory.appendChild(row);
        });
    }

    // Open saved chat
    async function openChat(chatId) {
        const chat = savedChats.find(c => c.id === chatId);
        if (!chat) return;

        currentChatId = chatId;
        conversation = chat.messages.map(m => ({
            sender:m.sender,
            text:m.text,
            chart:m.chart || null
        }));

        chatMessages.innerHTML = "";

        for (const message of chat.messages) {
            await addMessage(message.text, message.sender, message.chart || null);
        }

        renderHistory();
        userInput.focus();
    }

    // Send request to backend
    async function requestAI(message, isRegeneration = false) {
        if (isSending) return;

        isSending = true;
        sendButton.disabled = true;
        sendButton.textContent = "Thinking...";

        showTypingIndicator();

        try {
            const response = await fetch("/api/chat", {
                method:"POST",
                headers:{"Content-Type":"application/json"},
                body:JSON.stringify({
                    message:message,
                    history:conversation
                })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.reply || "Server error");

            removeTypingIndicator();

            const botReply = data.reply || "No response received.";
            await addMessage(botReply, "bot", data.chart);

            conversation.push({
                sender:"bot",
                text:botReply,
                chart:data.chart || null
            });

            saveCurrentChat();
        } catch (error) {
            removeTypingIndicator();
            console.error("LaptopGPT error:", error);
            await addMessage("Sorry, something went wrong. Please check the VS Code Terminal and try again.", "bot");
        } finally {
            isSending = false;
            sendButton.disabled = false;
            sendButton.textContent = "Send ➤";
            userInput.focus();
        }
    }

    // Send message
    async function sendMessage() {
        const message = userInput.value.trim();
        if (!message || isSending) return;

        lastUserMessage = message;
        await addMessage(message, "user");

        conversation.push({sender:"user",text:message});
        userInput.value = "";

        await requestAI(message);
    }

    // Regenerate latest answer
    async function regenerateLastResponse() {
        if (isSending) return;

        const lastUser = [...conversation].reverse().find(m => m.sender === "user");
        if (!lastUser) {
            alert("There is no question to regenerate.");
            return;
        }

        // Remove the most recent assistant response from the conversation
        const lastBotIndex = conversation.map(m => m.sender).lastIndexOf("bot");
        if (lastBotIndex !== -1) {
            conversation.splice(lastBotIndex, 1);
        }

        // Remove the last assistant message visually
        const botMessages = chatMessages.querySelectorAll(".bot-message");
        if (botMessages.length) {
            botMessages[botMessages.length - 1].remove();
        }

        await requestAI(lastUser.text, true);
    }

    // Suggestion cards
    window.sendSuggestion = function (suggestion) {
        userInput.value = suggestion;
        sendMessage();
    };

    // New chat
    if (newChatButton) {
        newChatButton.addEventListener("click", function () {
            saveCurrentChat();
            createNewChat();
        });
    }

    // Clear chat
    clearButton.addEventListener("click", function () {
        if (currentChatId) {
            savedChats = savedChats.filter(c => c.id !== currentChatId);
        }

        currentChatId = null;
        conversation = [];
        lastUserMessage = "";
        chatMessages.innerHTML = "";

        saveChats();
        addMessage("Chat cleared! Ask me a new laptop-related question.", "bot", null, false);
        renderHistory();

        userInput.value = "";
        userInput.focus();
    });

    // Send button and Enter key
    sendButton.addEventListener("click", sendMessage);

    userInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            sendMessage();
        }
    });

    // Sidebar links
    document.querySelectorAll(".sidebar-link").forEach(link => {
        link.style.cursor = "pointer";
        link.addEventListener("click", function () {
            document.querySelectorAll(".sidebar-link").forEach(item => item.classList.remove("active"));
            link.classList.add("active");
            userInput.focus();
        });
    });

    // Export button for current chat, inserted into header
    const header = document.querySelector(".header");
    if (header) {
        const exportButton = document.createElement("button");
        exportButton.type = "button";
        exportButton.textContent = "⬇ Export";
        exportButton.title = "Export current conversation";
        exportButton.style.cssText = `
            background:#101C2D;color:#9CCBFF;border:1px solid rgba(22,140,255,.25);
            padding:8px 12px;border-radius:8px;cursor:pointer;margin-left:auto;
        `;
        exportButton.addEventListener("click", exportCurrentChat);
        header.appendChild(exportButton);
    }

    // Initialize
    loadSavedChats();

    const latestChat = savedChats
        .filter(chat => !chat.archived)
        .sort((a,b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))[0];

    if (latestChat) {
        openChat(latestChat.id);
    } else {
        createNewChat();
    }

    renderHistory();
    console.log("LaptopGPT enhanced JavaScript loaded.");
});
