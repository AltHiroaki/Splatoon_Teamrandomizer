// script.js

// ページ読み込み完了後に実行
document.addEventListener('DOMContentLoaded', () => {
    const btnMakeTeams = document.getElementById('btnMakeTeams');
    const btnMakeDraft = document.getElementById('btnMakeDraft');
    const inputData = document.getElementById('inputData');
    const resultSection = document.getElementById('resultSection');
    const resultTitle = document.getElementById('resultTitle');

    // チーム作成ボタン
    btnMakeTeams.addEventListener('click', () => {
        const players = parseInput(inputData.value);
        if (players.length === 0) return;
        if (players.length < 4) {
            alert("人数が足りません。最低4人必要です。");
            return;
        }

        const teams = createBalancedTeams(players);
        if (!teams) return;
        renderTeamsTable(teams);
        
        resultTitle.textContent = "チーム分け結果";
        resultSection.style.display = 'block';
    });

    // ドラフトグループ作成ボタン
    btnMakeDraft.addEventListener('click', () => {
        const players = parseInput(inputData.value);
        if (players.length === 0) return;

        const groups = createDraftGroups(players);
        renderDraftTable(groups);

        resultTitle.textContent = "ドラフト用グループ分け (パワー順)";
        resultSection.style.display = 'block';
    });
});

/**
 * 入力テキストを解析してプレイヤー配列を返す関数
 * Excelからのコピペ (タブ区切り) に対応
 */
function parseInput(text) {
    if (!text.trim()) {
        alert("データを入力してください。");
        return [];
    }

    const lines = text.trim().split('\n');
    const players = [];

    lines.forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed) return;

        // タブまたはスペースで区切る
        // Excelからのコピペは通常タブ区切り
        let parts = trimmed.split(/\t/);
        
        // もしタブがなければスペース区切りを試す（念の為）
        if (parts.length < 2) {
            const m = trimmed.match(/^(.*\S)\s+([^\s]+)$/);
            if (!m) return;
            parts = [m[1], m[2]];
        }

        if (parts.length >= 2) {
            const name = parts[0].trim();
            // カンマや全角数字が入っている場合の対策をして数値化
            const powerStr = normalizePowerText(parts[1]);
            const power = parseFloat(powerStr);

            if (name && !isNaN(power)) {
                players.push({ name, power });
            }
        }
    });

    if (players.length === 0) {
        alert("有効なデータが見つかりませんでした。\n「名前 [タブ] パワー」の形式になっているか確認してください。");
    }
    
    // パワーの降順（強い順）にソートしておく
    players.sort((a, b) => b.power - a.power);

    return players;
}

/**
 * チーム分けアルゴリズム
 * パワー差が最小になるように振り分ける
 */
function createBalancedTeams(players) {
    const teamCount = Math.floor(players.length / 4); // 4人チームを作る
    if (teamCount < 1) {
        return null;
    }

    // チームの初期化
    let teams = Array.from({ length: teamCount }, (_, i) => ({
        id: i + 1,
        members: [],
        totalPower: 0
    }));

    const assignedPlayers = [];
    const unassignedPlayers = []; // 余った人

    // プレイヤーを強い順から割り当てていく（貪欲法の一種）
    // 合計パワーが一番低いチームに、残っている一番強い人を入れる
    players.forEach(player => {
        // まだ定員(4人)に達していないチームを探す
        const availableTeams = teams.filter(t => t.members.length < 4);

        if (availableTeams.length > 0) {
            // 定員未満のチームの中で、一番合計パワーが低いチームを探す
            availableTeams.sort((a, b) => a.totalPower - b.totalPower);
            const targetTeam = availableTeams[0];

            targetTeam.members.push(player);
            targetTeam.totalPower += player.power;
            assignedPlayers.push(player);
        } else {
            // チームに入りきらなかった人（余り）
            unassignedPlayers.push(player);
        }
    });

    return { teams, unassignedPlayers };
}

/**
 * ドラフト用グループ分け
 * パワー順に4つのグループに分ける
 */
function createDraftGroups(players) {
    // すでにparseInputでパワー順にソート済み

    // 4分割する
    const groups = [[], [], [], []];
    const total = players.length;
    
    players.forEach((player, index) => {
        // どのグループに入るか計算 (0~3)
        // 例: 12人なら 0,1,2, 3,4,5, 6,7,8, 9,10,11 のように分割
        // 単純に上から均等に割る
        const groupIndex = Math.floor( (index / total) * 4 );
        // 稀に計算誤差で4になるのを防ぐ
        const safeIndex = Math.min(groupIndex, 3);
        
        groups[safeIndex].push(player);
    });

    return groups;
}
/**
 * チーム分け結果をHTMLテーブルにする（修正版）
 */
function renderTeamsTable(data) {
    const { teams, unassignedPlayers } = data;
    const outputContainer = document.getElementById('outputContainer');
    
    // チーム番号順に並べ直す
    teams.sort((a, b) => a.id - b.id);

    let html = '<table><thead><tr><th>チーム名</th><th>メンバー</th><th>Xパワー</th><th>チーム合計</th></tr></thead><tbody>';

    teams.forEach(team => {
        team.members.forEach((member, index) => {
            html += `<tr>`;
            if (index === 0) {
                html += `<td rowspan="${team.members.length}" style="vertical-align: middle; font-weight:bold;">チーム ${team.id}</td>`;
            }
            
            // ここに class="name-cell" と class="power-cell" を追加しました
            html += `<td class="name-cell">${escapeHtml(member.name)}</td>`;
            html += `<td class="power-cell">${member.power}</td>`;
            
            if (index === 0) {
                html += `<td rowspan="${team.members.length}" style="vertical-align: middle; font-weight:bold; text-align:right;">${Math.round(team.totalPower)}</td>`;
            }
            html += `</tr>`;
        });
    });

    html += '</tbody></table>';

    if (unassignedPlayers.length > 0) {
        html += '<h3>チーム未所属 (調整枠)</h3><table><thead><tr><th>名前</th><th>Xパワー</th></tr></thead><tbody>';
        unassignedPlayers.forEach(p => {
            // ここにも追加
            html += `<tr><td class="name-cell">${escapeHtml(p.name)}</td><td class="power-cell">${p.power}</td></tr>`;
        });
        html += '</tbody></table>';
    }

    outputContainer.innerHTML = html;
}

/**
 * ドラフト用結果をHTMLテーブルにする（修正版）
 */
function renderDraftTable(groups) {
    const groupNames = ["グループA (上位)", "グループB", "グループC", "グループD (下位)"];
    const outputContainer = document.getElementById('outputContainer');
    
    let html = '<table><thead><tr><th>グループ</th><th>名前</th><th>Xパワー</th></tr></thead><tbody>';

    groups.forEach((group, i) => {
        group.forEach((member, j) => {
            html += `<tr>`;
            if (j === 0) {
                html += `<td rowspan="${group.length}" style="vertical-align: middle; font-weight:bold;">${groupNames[i]}</td>`;
            }
            // ここに class="name-cell" と class="power-cell" を追加しました
            html += `<td class="name-cell">${escapeHtml(member.name)}</td>`;
            html += `<td class="power-cell">${member.power}</td>`;
            html += `</tr>`;
        });
    });

    html += '</tbody></table>';
    outputContainer.innerHTML = html;
}

function normalizePowerText(value) {
    return value
        .trim()
        .replace(/[，,]/g, '')
        .replace(/[．。]/g, '.')
        .replace(/[－ー―]/g, '-')
        .replace(/[０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0));
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        return map[ch];
    });
}
