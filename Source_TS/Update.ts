import { checkTab, stageResetType } from './Check';
import { changeSubtab } from './Hotkeys';
import Overlimit from './Limit';
import { assignInnerHTML, cacheImage, getClass, getId, getQuery, toggleSwap } from './Main';
import { effectsCache, global, player } from './Player';
import { MDStrangenessPage, Notify, checkProgress, errorNotify, globalSave, setTheme, specialHTML } from './Special';
import { calculateBuildingsCost, stageResetCheck, setActiveStage, calculateEffects, assignBuildingsProduction, assignResetInformation, calculateVerseCost, calculateTreeCost, calculateStrangenessCost } from './Stage';
import type { gameSubtab, gameTab } from './Types';

/** Tab being null will test current tab/subtab being unlocked and updates subtab list. 'Force' forces tab load */
export const switchTab = (tab = null as null | gameTab, subtab = null as null | gameSubtab, force = false): void => {
    const oldTab = global.tabs.current;
    if (tab === null) {
        if (!checkTab(oldTab)) { return switchTab('stage', null, true); }

        let subtabAmount = 0;
        for (const inside of global.tabs[oldTab].list) {
            const unlocked = checkTab(oldTab, inside);
            getId(`${oldTab}SubtabBtn${inside}`).style.display = unlocked ? '' : 'none';
            if (unlocked) {
                subtabAmount++;
            } else if (global.tabs[oldTab].current === inside) {
                switchTab(oldTab, global.tabs[oldTab].list[0], true);
            }
        }
        getId('subtabs').style.visibility = subtabAmount > 1 ? '' : 'hidden';
        return;
    } else if (subtab === null) {
        if (oldTab === tab) { return changeSubtab('up'); }
        if (!force && !checkTab(tab)) { return; }
        getId(`${oldTab}Tab`).style.display = 'none';
        getId(`${oldTab}TabBtn`).classList.remove('tabActive');

        global.tabs.current = tab;
        getId(`${tab}Tab`).style.display = '';
        getId(`${tab}TabBtn`).classList.add('tabActive');

        let subtabAmount = 0;
        for (const inside of global.tabs[oldTab].list) {
            getId(`${oldTab}SubtabBtn${inside}`).style.display = 'none';
        }
        for (const inside of global.tabs[tab].list) {
            if (checkTab(tab, inside)) {
                getId(`${tab}SubtabBtn${inside}`).style.display = '';
                subtabAmount++;
            } else if (global.tabs[tab].current === inside) {
                switchTab(tab, global.tabs[tab].list[0], true);
            }
        }
        getId('subtabs').style.visibility = subtabAmount > 1 ? '' : 'hidden';
        if (globalSave.SRSettings[0]) { getId('SRTab').textContent = `Current tab is ${tab}${subtabAmount > 1 ? ` and subtab is ${global.tabs[tab].current}` : ''}`; }
    } else {
        if (!force && !checkTab(tab, subtab)) { return; }
        const oldSubtab = global.tabs[tab].current;
        getId(`${tab}Subtab${oldSubtab}`).style.display = 'none';
        getId(`${tab}SubtabBtn${oldSubtab}`).classList.remove('tabActive');

        global.tabs[tab].current = subtab;
        getId(`${tab}Subtab${subtab}`).style.display = '';
        getId(`${tab}SubtabBtn${subtab}`).classList.add('tabActive');
        if (oldTab !== tab) { return; }
        if (globalSave.SRSettings[0]) { getId('SRTab').textContent = `Current subtab is ${subtab}, part of ${tab} tab`; }
    }

    const active = player.stage.active;
    if (tab === 'upgrade' ? global.tabs.upgrade.current === 'Elements' : tab === 'Elements') {
        if (active !== 4 && active !== 5) {
            if (tab === 'upgrade' && subtab === null) {
                switchTab('upgrade', 'Upgrades', true);
            } else {
                setActiveStage(global.trueActive === 5 ? 5 : 4, global.trueActive);
                stageUpdate();
            }
            return;
        }
    } else if (global.trueActive !== active) {
        setActiveStage(global.stageInfo.activeVisual.includes(global.trueActive) ? global.trueActive : Math.min(player.stage.current, 5));
        stageUpdate();
        return;
    }
    visualUpdate();
    numbersUpdate();
};

export const numbersUpdate = (ignoreOffline = false) => {
    if (global.offline.active && !ignoreOffline) { return; }
    const tab = global.tabs.current;
    const subtab = global.tabs[tab].current;
    const active = player.stage.active;
    const buildings = player.buildings[active];
    const challenge = player.challenges.active;
    const vacuum = player.inflation.vacuum;

    if (!global.debug.timeLimit) {
        let noTime = null as boolean | null;
        if (challenge !== null) {
            noTime = player.time[global.challengesInfo[challenge].resetType] > global.challengesInfo[challenge].time;
        } else if (!vacuum && player.tree[0][4] < 1 && player.progress.main >= 11) {
            const s = Math.min(player.stage.current, 4);
            const info = global.milestonesInfo;
            for (let i = 0; i < 2; i++) {
                if (player.milestones[s][i] >= info[s].scaling[i].length) {
                    if (s === 4 && player.milestones[5][i] < info[5].scaling[i].length) {
                        noTime = player.time.stage > info[5].reward[i];
                    }
                } else { noTime = player.time.stage > info[s].reward[i]; }
                if (noTime === false) { break; }
            }
        }

        if (noTime) {
            Notify(`Time limit has been reached for ${challenge !== null ? `the ${global.challengesInfo[challenge].name}` : 'all Milestones'}`);
            global.debug.timeLimit = true;
        } else if (noTime === null) { global.debug.timeLimit = true; }
    }

    if (!globalSave.toggles[4]) {
        for (let i = 0; i < globalSave.resources.length; i++) {
            const name = globalSave.resources[i] as keyof typeof specialHTML.globalResources;
            getQuery(`#globalStat${i + 1} span`).textContent = specialHTML.globalResources[name].resource();
        }
    }
    if (active === 1) {
        getId('footerStat1Span').textContent = format(buildings[0].current, { padding: true });
        getId('footerStat2Span').textContent = format(player.discharge.energy, { padding: 'exponent' });
    } else if (active === 2) {
        getId('footerStat1Span').textContent = format(buildings[0].current, { padding: true });
        getId('footerStat2Span').textContent = format(buildings[1].current, { padding: true });
        getId('footerStat3Span').textContent = format(player.vaporization.clouds, { padding: true });
    } else if (active === 3) {
        getId('footerStat1Span').textContent = format(player.accretion.rank !== 0 ? buildings[0].current : global.accretionInfo.rankCost[0], { padding: true });
    } else if (active === 4 || active === 5) {
        const stars = player.buildings[4];

        getId('footerStat1Span').textContent = format(stars[0].current, { padding: true });
        getId('footerStat2Span').textContent = format(player.collapse.mass, { padding: true });
        if (active === 5) {
            getId('footerStat3Span').textContent = format(new Overlimit(stars[1].current).allPlus(stars[2].current, stars[3].current, stars[4].current, stars[5].current), { padding: true });
        }
    } else if (active === 6) {
        getId('footerStat1Span').textContent = format(buildings[0].current, { padding: true });
        getId('footerStat2Span').textContent = format(player.darkness.energy, { padding: 'exponent' });
        getId('footerStat3Span').textContent = format(player.darkness.fluid, { padding: true });
    }

    if (tab === 'stage') {
        if (subtab === 'Structures') {
            const buildingsInfo = global.buildingsInfo;
            const howMany = global.hotkeys.shift ? (global.hotkeys.ctrl ? 100 : 1) : global.hotkeys.ctrl ? 10 : player.toggles.buyX;
            const speed = global.inflationInfo.globalSpeed;

            const notActiveStage = !global.stageInfo.activeAll.includes(active);
            if (active === 2 && buildings[2].true < 1) { assignBuildingsProduction.S2Build2(true); }
            for (let i = 1; i < buildingsInfo.maxActive[active]; i++) {
                const trueCountID = getId(`building${i}True`);
                getId(`building${i}Cur`).textContent = format(buildings[i].current, { padding: trueCountID.style.display !== 'none' });
                getId(`building${i}Prod`).textContent = format(buildingsInfo.type[active][i - 1] === 'producing' ? new Overlimit(buildingsInfo.producing[active][i]).multiply(speed) : buildingsInfo.producing[active][i], { padding: true });
                trueCountID.textContent = `[${format(buildings[i].true, { padding: 'exponent' })}]`;

                let lockText;
                if (notActiveStage) {
                    lockText = `${global.stageInfo.word[active]} is not active`;
                } else if (active === 3) {
                    if (i > 1 && player.upgrades[3][global.accretionInfo.unlockA[i - 2]] !== 1) {
                        lockText = 'Unlocked with Upgrade';
                    }
                } else if (active === 4) {
                    if (i === 5 ? player.elements[26] < 1 : player.researchesExtra[4][0] < i - 1) {
                        lockText = `Unlocked with ${i === 5 ? 'Element' : 'Research'}`;
                    } else if (player.researchesExtra[5][0] < 1 && player.collapse.mass < global.collapseInfo.unlockB[i]) {
                        lockText = `Unlocked at ${format(global.collapseInfo.unlockB[i])} Mass`;
                    }
                } else if (active === 5) {
                    if (i === 3 && player.researchesExtra[5][0] < 1) {
                        lockText = 'Unlocked with Research';
                    }
                } else if (active === 6) {
                    if (/*i === 0 &&*/ player.upgrades[6][0] !== 1 && player.researches[6][0] < 6) {
                        lockText = 'Unlocked with Research';
                    }
                }
                if (lockText !== undefined) {
                    getId(`building${i}`).classList.remove('availableB');
                    getId(`building${i}Btn`).textContent = lockText;
                    getId(`building${i}BuyX`).textContent = 'Locked';
                    continue;
                }

                let costName: string;
                let currency: number | Overlimit;
                let free = false;
                let multi = true;
                if (active === 5 && i === 3) { //Galaxy
                    costName = 'Mass';
                    currency = player.collapse.mass;
                    multi = false;
                } else {
                    let e = i - 1;
                    let extra = active;
                    if (active === 1) {
                        if (player.tree[1][8] >= 1) {
                            free = true;
                        } else if (i === 1 && vacuum) {
                            free = (player.challenges.supervoid[3] >= 5 || player.researchesExtra[1][2] >= 1) && player.strangeness[1][8] >= 1;
                        }
                    } else if (active === 2) {
                        if (i !== 1) { e = 1; }
                        free = player.tree[1][8] >= 2;
                    } else if (active >= 3) {
                        e = 0;
                        if (active === 5) { extra = 4; }
                        if (active < 6) { free = player.tree[1][8] >= (active === 3 ? 3 : 4); }
                    }

                    costName = buildingsInfo.name[extra][e];
                    currency = player.buildings[extra][e].current;
                }

                let buy = 1;
                const cost = calculateBuildingsCost(i, active);
                if (howMany !== 1 && multi) {
                    const scaling = buildingsInfo.increase[active][i];
                    if (free) {
                        buy = howMany <= 0 ? Math.max(Math.floor(new Overlimit(currency).divide(cost).log(scaling).toNumber()) + 1, 1) : howMany;
                        if (buy > 1) { cost.multiply(new Overlimit(scaling).power(buy - 1)); }
                    } else {
                        buy = howMany <= 0 ? Math.max(Math.floor(new Overlimit(currency).multiply(scaling - 1).divide(cost).plus(1).log(scaling).toNumber()), 1) : howMany;
                        if (buy > 1) { cost.multiply(new Overlimit(scaling).power(buy).minus(1).divide(scaling - 1)); }
                    }
                }

                getId(`building${i}`).classList[cost.lessOrEqual(currency) ? 'add' : 'remove']('availableB');
                getId(`building${i}Btn`).textContent = `Need: ${format(cost, { padding: true })} ${costName}`;
                getId(`building${i}BuyX`).textContent = format(buy, { padding: 'exponent' });
            }
            if (active === 1) {
                const dischargeInfo = global.dischargeInfo;
                getId('reset0Button').textContent = player.upgrades[1][5] !== 1 ? 'Unlocked with Upgrade' : dischargeInfo.energyTrue > player.discharge.energy ? 'Reset to regain spent Energy' : `Next goal is ${format(dischargeInfo.next, { padding: true })} Energy`;
                getQuery('#tritiumEffect > span').textContent = format(dischargeInfo.tritium * speed, { padding: true });
                getQuery('#dischargeEffect > span').textContent = format(dischargeInfo.base ** dischargeInfo.total, { padding: true });
                getQuery('#energySpent > span').textContent = format(dischargeInfo.energyTrue - player.discharge.energy, { padding: 'exponent' });
                if (vacuum) {
                    const preonCap = calculateEffects.preonsHardcap();
                    getId('preonCapRatio').textContent = format(assignBuildingsProduction.S1Build1(true).divide(preonCap), { padding: true });
                    getQuery('#preonCap > span').textContent = format(preonCap.multiply(speed), { padding: true });
                }
            } else if (active === 2) {
                getId('reset0Button').textContent = player.upgrades[2][2] !== 1 ? 'Unlocked with Upgrade' : `Reset for ${format(Math.max(global.vaporizationInfo.get, 0), { padding: true })} Clouds`;
                getQuery('#cloudEffect > span').textContent = format(calculateEffects.clouds(), { padding: true });
                if (vacuum) {
                    getQuery('#molesProduction > span').textContent = format(global.dischargeInfo.tritium / 6.02214076e23 * speed, { padding: true });
                }

                const rainNow = calculateEffects.S2Extra1(player.researchesExtra[2][1]);
                const rainAfter = calculateEffects.S2Extra1(player.researchesExtra[2][1], true);
                getQuery('#vaporizationBoostTotal > span').textContent = format((calculateEffects.clouds(true) / calculateEffects.clouds()) * (rainAfter / rainNow) * (calculateEffects.S2Extra2(rainAfter) / calculateEffects.S2Extra2(rainNow)), { padding: true });
            } else if (active === 3) {
                let hoverBase = buildingsInfo.hoverText[3][3];
                if (player.strangeness[3][3] >= 1) { hoverBase += `\nCosmic dust, Planetesimals ^${format(vacuum ? 0.1 : 0.2)} (${format(effectsCache.S3Strange3, { padding: true })})`; }
                getId('building4ProdDiv').dataset.title = hoverBase;
                getQuery('#dustSoftcap > span').textContent = format(global.accretionInfo.softcap, { padding: !vacuum && player.strangeness[3][9] >= 1 });
                getId('reset0Button').textContent = notActiveStage ? 'Accretion is not active' : player.accretion.rank >= global.accretionInfo.maxRank ? 'Max Rank achieved' :
                    `Next Rank is ${player.strangeness[3][4] >= 2 ? `in ${format(player.accretion.rank !== 0 ? new Overlimit(calculateEffects.rankCost()).minus(buildings[0].reset).max(0) : 0, { padding: true })}` : format(calculateEffects.rankCost())} Mass`;
                if (vacuum) {
                    getQuery('#massProduction > span').textContent = format(new Overlimit(assignBuildingsProduction.S1Build1()).multiply(1.78266192e-33 * speed), { padding: true });
                    getQuery('#submersionBoost > span').textContent = format(calculateEffects.submersion(), { padding: true });
                    if (player.researchesExtra[3][5] < 1) {
                        const dustCap = calculateEffects.dustHardcap();
                        getId('dustCapRatio').textContent = format(assignBuildingsProduction.S3Build1(true).divide(dustCap), { padding: true });
                        getQuery('#dustCap > span').textContent = format(dustCap, { padding: true });
                    }
                }
            } else if (active === 4 || active === 5) {
                const collapseInfo = global.collapseInfo;
                const starProd = buildingsInfo.producing[4];
                let total = player.strangeness[4][4] >= 3 ? 1 : (calculateEffects.mass(true) / calculateEffects.mass()) * ((1 + (calculateEffects.S5Upgrade2(true) - calculateEffects.S5Upgrade2()) / global.mergeInfo.base) ** (player.buildings[5][3].true * 2));
                if (player.strangeness[4][4] < 2) {
                    const restProd = new Overlimit(starProd[1]).allPlus(starProd[3], starProd[4], starProd[5]);
                    total *= new Overlimit(starProd[2]).multiply(calculateEffects.star[0](true) / collapseInfo.starEffect[0]).plus(restProd).divide(restProd.plus(starProd[2])).replaceNaN(1).toNumber() * (calculateEffects.star[1](true) / collapseInfo.starEffect[1]) * (calculateEffects.star[2](true) / collapseInfo.starEffect[2]) * (calculateEffects.S4Research4(true) / calculateEffects.S4Research4());
                }

                if (active === 4) {
                    getId('reset0Button').textContent = player.upgrades[4][0] !== 1 ? 'Unlocked with Upgrade' : `Collapse is at ${format(collapseInfo.newMass, { padding: true })} Mass`;
                    getQuery('#solarMassEffect > span').textContent = format(calculateEffects.mass(), { padding: true });
                    for (let i = 0; i < 3; i++) {
                        getId(`special${i + 1}Cur`).textContent = format(player.collapse.stars[i], { padding: 'exponent' });
                        getId(`special${i + 1}Get`).textContent = format(collapseInfo.starCheck[i], { padding: 'exponent' });
                        getQuery(`#star${i + 1}Effect > span`).textContent = format(collapseInfo.starEffect[i], { padding: true });
                    }
                    if (player.strangeness[4][4] < 3) { getQuery('#collapseBoostTotal > span').textContent = format(total, { padding: true }); }
                    if (vacuum) {
                        getQuery('#mainCap > span').textContent = format(collapseInfo.solarCap, { padding: true });
                        getId('mainCapTill').textContent = format(assignResetInformation.timeUntil(), { padding: true });
                    }
                } else if (active === 5) {
                    const merge = player.merge;
                    const stable = vacuum || (challenge === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1);
                    if (stable) {
                        const mergeInfo = global.mergeInfo;

                        const mergeEffects = [calculateEffects.reward[0](), calculateEffects.reward[1]()];
                        const remaining = calculateEffects.mergeMaxResets(true) - merge.resets;
                        getId('reset0Button').textContent = `Can reset ${remaining} more time${remaining !== 1 ? 's' : ''}`;
                        for (let i = 0; i < 2; i++) {
                            getId(`special${i + 1}Cur`).textContent = format(merge.rewards[i], { padding: 'exponent' });
                            getId(`special${i + 1}Get`).textContent = format(mergeInfo.checkReward[i], { padding: 'exponent' });
                            getQuery(`#merge${i + 1}Effect > span`).textContent = format(mergeEffects[i], { padding: true });
                        }
                        if (vacuum) { getQuery('#mainCapHardS5 > span').textContent = format(collapseInfo.solarCap, { padding: true }); }
                        const after = calculateEffects.reward[0](true);
                        getQuery('#mergeBoostTotal > span').textContent = format(((buildings[3].true / Math.max(buildings[1].current.toNumber(), 1) + 1) * (buildings[3].true / Math.max(buildings[2].current.toNumber(), 1) + 1)) ** 0.5 * (buildings[3].true / (mergeInfo.galaxies + 1) + 1) * (after / mergeEffects[0]) * (calculateEffects.reward[0](true, calculateEffects.reward[1](true)) / after), { padding: true });

                        const groupsCost = calculateEffects.groupsCost();
                        const groupsTotal = player.researchesExtra[5][1] >= 2;
                        getQuery('#merge1Effect > span:last-of-type').textContent = `${groupsCost}`;
                        getQuery('#merge1Effect > span:nth-of-type(2)').textContent = `${Math.max((groupsTotal ? mergeInfo.galaxies : buildings[3].true) - (mergeInfo.checkReward[0] + merge[groupsTotal ? 'rewards' : 'claimed'][0]) * groupsCost, 0)}`;
                        const clustersTotal = player.researchesExtra[5][4] >= 2;
                        getQuery('#merge2Effect > span:nth-of-type(2)').textContent = `${Math.max((clustersTotal ? mergeInfo.galaxies : buildings[3].true) - (mergeInfo.checkReward[1] + merge[clustersTotal ? 'rewards' : 'claimed'][1]) * 100, 0)}`;
                    }
                    if (player.upgrades[5][3] !== 1) {
                        getId('reset0Button').textContent = 'Unlocked with Upgrade';
                    } else if (vacuum ? (global.sessionToggles[2] && player.challenges.stability >= 4 && challenge === null) : (challenge === 1 ? !stable : !global.sessionToggles[2] || !stable)) {
                        const requirement = vacuum ? 0 : calculateEffects.mergeRequirement();
                        getId('reset0Button').textContent = player.buildings[5][3].true >= requirement && player.progress.main >= 15 ? `Change Vacuum state to ${!vacuum}` : `Requires ${format(requirement)} Galaxies`;
                    }
                    const names = buildingsInfo.name[4];
                    let hoverBase1 = `${buildingsInfo.hoverText[5][0]}:\n${names[1]}`;
                    for (let i = 2; i < player.researches[5][0] + 2; i++) { hoverBase1 += `, ${names[i]}`; }
                    getId('building1ProdDiv').dataset.title = hoverBase1;
                    const max = vacuum ? 5 : 4;
                    let hoverBase2 = `${buildingsInfo.hoverText[5][1]}:\n${names[max]}`;
                    for (let i = 1; i < player.researches[5][1] + 1; i++) { hoverBase2 += `, ${names[max - i]}`; }
                    getId('building2ProdDiv').dataset.title = hoverBase2;
                    getQuery('#elementsProductionS5 > span').textContent = format(new Overlimit(starProd[1]).allPlus(starProd[2], starProd[3], starProd[4], starProd[5]).multiply(speed), { padding: true });
                    if (player.strangeness[4][4] < 3) {
                        if (player.strangeness[4][4] < 2) { getQuery('#mainCapPostS5 > span').textContent = format(collapseInfo[vacuum ? 'solarCap' : 'newMass'] * (calculateEffects.star[2](true) / collapseInfo.starEffect[2]), { padding: true }); }
                        getQuery('#collapseBoostTotalS5 > span').textContent = format(total, { padding: true });
                    }
                    getQuery('#mainCapS5 > span').textContent = format(collapseInfo.newMass, { padding: true });
                    getQuery('#timeSinceGalaxy > span').textContent = format(merge.since, { type: 'time' });
                }
            } else if (active === 6) {
                const mergeInfo = global.mergeInfo;

                getId('darkSoftcap').textContent = format(calculateEffects.darkSoftcap(), { padding: true });
                for (let i = 0; i < 2; i++) {
                    getId(`verse${i}Cur`).textContent = format(player.verses[i].current, { padding: 'exponent' });

                    let lockText;
                    let production = assignBuildingsProduction[`verse${i as 0}`]() * speed;
                    if (i === 0) {
                        if (challenge !== null) {
                            if (player.progress.main < 24) {
                                lockText = 'Disabled by the Challenge';
                            } else if (global.challengesInfo[0].time < player.time[global.challengesInfo[0].resetType]) {
                                lockText = 'Out of Challenge time';
                            }
                        } else if (!vacuum) {
                            if (player.tree[1][9] < 1) {
                                lockText = 'Requires true Vacuum state';
                            } else if (player.tree[0][4] < 1) {
                                lockText = "Requires 'Void Milestones'";
                            }
                        }
                        const trueID = getId('verse0True');
                        const types = player.verses[0].true;
                        const which = player.progress.main < 24 ? 0 : (vacuum ? (challenge === 0 ? (player.toggles.supervoid ? 3 : 2) : 0) : (challenge === 1 ? 4 : 1));
                        trueID.textContent = `[${format(types[which], { padding: 'exponent' })}${global.versesInfo.true !== types[which] ? ` + ${format(global.versesInfo.true - types[which], { padding: 'exponent' })}` : ''}]`;
                        let title = `${global.versesInfo.name[which]}: ${format(types[which])}`;
                        for (let n = 0; n < types.length; n++) {
                            if (which !== n && types[n] !== 0) { title += ` + ${global.versesInfo.name[n]}: ${format(types[n])}`; }
                        }
                        if (player.progress.main >= 25) { title += ` | Types: ${format(global.versesInfo.types)}`; }
                        trueID.dataset.title = title;

                        const softcap = calculateEffects.darkSoftcap();
                        const resource = buildings[0].current.toNumber();
                        if (resource >= softcap) { production = ((softcap * (softcap + 24 * production) + 8 * resource * (2 * resource + softcap)) ** 0.5 - softcap) / 4 - resource; }
                    } else { //i === 1
                        const softcap = Math.max(production * 600, 1);
                        const resource = player.cosmon[2].current;
                        if (resource >= softcap) { production = ((resource / softcap) ** 2 + production / softcap) ** 0.5 * softcap - resource; }
                    }
                    getId(`verse${i}Prod`).textContent = format(production, { padding: true });
                    if (lockText !== undefined) {
                        getId(`verse${i}`).classList.remove('availableB');
                        getId(`verse${i}Btn`).textContent = lockText;
                        getId(`verse${i}BuyX`).textContent = 'Locked';
                        continue;
                    }

                    const cost = calculateVerseCost(i);
                    getId(`verse${i}`).classList[cost <= (i === 0 ? mergeInfo.score : global.versesInfo.types) ? 'add' : 'remove']('availableB');
                    getId(`verse${i}Btn`).textContent = `Need: ${format(cost, { padding: 'exponent' })} ${i === 0 ? 'Merge score' : 'Universe types'}`;
                    getId(`verse${i}BuyX`).textContent = '1';
                }
                if (player.strangeness[6][3] >= 1) {
                    getId('reset0Button').textContent = player.upgrades[6][0] !== 1 ? 'Unlocked with Upgrade' : `Reset for ${format(Math.max(assignResetInformation.newFluid(), 0), { padding: true })} ${global.april.dark} fluid`;
                    getQuery('#darkEnergySpent > span:not(.aprilLight)').textContent = format(global.dischargeInfo.energyStage[6] - player.darkness.energy, { padding: 'exponent' });
                    const darkPost = calculateEffects.darkFluid(true);
                    getQuery('#nucleationBoostTotal > span').textContent = format((darkPost / global.inflationInfo.fluidEffect) * (calculateEffects.effectiveDarkEnergy(darkPost) / calculateEffects.effectiveDarkEnergy()) ** (player.researchesExtra[6][3] / 40), { padding: true });
                }
                if (vacuum || (challenge === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1)) {
                    const merge = player.merge;
                    getId('mergeScore0Cur').textContent = format(mergeInfo.galaxies, { padding: 'exponent' });
                    getId('mergeScore1Cur').textContent = format(merge.rewards[0] * 2, { padding: 'exponent' });
                    getId('mergeScore2Cur').textContent = format(merge.rewards[1] * 4, { padding: 'exponent' });
                    getId('mergeScoreTotal').textContent = format(mergeInfo.score, { padding: 'exponent' });
                    const maxSafe = calculateEffects.mergeMaxResets();
                    getId('mergeScoreAfter').textContent = format(calculateEffects.mergeScorePost(maxSafe), { padding: 'exponent' });

                    getQuery('#mergeResets > span').textContent = format(merge.resets, { padding: 'exponent' });
                    getQuery('#mergeResets > span:nth-of-type(2)').textContent = format(calculateEffects.mergeMaxResets(true), { padding: 'exponent' });
                    getQuery('#mergeResetsSafe > span').textContent = format(maxSafe, { padding: 'exponent' });
                }
                getQuery('#universeTime > span').textContent = format(player.time.universe, { type: 'time' });
                getId('universeTime').dataset.title = `In-game time: ${format(player.inflation.age, { type: 'time' })}`;
            }

            const cosmonGain = calculateEffects.cosmonGain();
            getId('reset2Button').textContent = (vacuum && player.darkness.energy >= 1000) || global.versesInfo.true >= 1 ? `Big ${vacuum && player.darkness.energy >= 1000 ? 'Rip' : 'Crunch'} for ${format(cosmonGain, { padding: true })} Cosmons` : 'Requires a self-made Universe';
            if (!vacuum && (active < 4 || active >= 6)) {
                const dark = active === 6 && player.strangeness[6][3] >= 1 && player.tree[0][4] >= 1;
                getId('stageReward').textContent = format(calculateEffects.strangeGain(false, active !== 6 || player.tree[1][9] < 1), { padding: true });
                getId('reset1Button').textContent = stageResetCheck(active) ? 'Requirements are met' : active === 6 && !dark ? 'No Stage resets available' :
                    `Requires ${dark ? `${format(1000)} ${global.april.dark} energy` : active === 3 ? `${format(2.45576045e31)} Mass` : active === 2 ? `${format(1.19444e29)} Drops` : `${format(1.67133125e21)} Molecules`}`;
            } else {
                if (player.elements[26] < 0.5) { assignResetInformation.quarksGain(); }
                getId('stageReward').textContent = format(global.strangeInfo.strangeGain[0], { padding: true });
                if (challenge !== null && global.challengesInfo[challenge].resetType === 'stage' && global.challengesInfo[challenge].time < player.time.stage) { getId('reset1Button').textContent = 'Out of Challenge time'; }
            }
            getQuery('#stageTime > span').textContent = format(player.time.stage, { type: 'time' });
            getId('stageTime').dataset.title = `In-game time: ${format(player.stage.time, { type: 'time' })}`;
            getQuery('#globalSpeed > span').textContent = format(speed, { padding: true });
        } else if (subtab === 'Advanced') {
            getChallengeDescription();
            getChallengeRewards();
        }
    } else if (tab === 'upgrade' || tab === 'Elements') {
        if (subtab === 'Upgrades') {
            for (let i = 0; i < global.upgradesInfo[active].maxActive; i++) { visualUpdateUpgrades(i, active, 'upgrades'); }
            for (let i = 0; i < global.researchesInfo[active].maxActive; i++) { visualUpdateResearches(i, active, 'researches'); }
            for (let i = 0; i < global.researchesExtraInfo[active].maxActive; i++) { visualUpdateResearches(i, active, 'researchesExtra'); }
            for (let i = 0; i < global.researchesAutoInfo.name.length; i++) { visualUpdateResearches(i, 0, 'researchesAuto'); }
            visualUpdateResearches(0, active, 'ASR');
            getUpgradeDescription(global.lastUpgrade[active][1]);
        } else if (subtab === 'Elements') {
            for (let i = 0; i < global.elementsInfo.name.length; i++) { visualUpdateUpgrades(i, 4, 'elements'); }
            if (global.lastElement !== 0) { getUpgradeDescription('elements'); }
        }
    } else if (tab === 'strangeness') {
        if (subtab === 'Matter') {
            const interstellar = vacuum || active === 4 || active === 5;
            if (interstellar && player.elements[26] < 0.5) { assignResetInformation.quarksGain(); }
            const mainGain = interstellar ? global.strangeInfo.strangeGain[0] : calculateEffects.strangeGain(false, active !== 6 || player.tree[1][9] < 1);
            getId('strange0Gain').textContent = format(mainGain, { padding: true });
            getId('strangeRate').textContent = format(mainGain / player.time.stage, { type: 'income' });
            getId('strange0Cur').textContent = format(player.strange[0].current, { padding: true });
            getId('strange1Cur').textContent = format(player.strange[1].current, { padding: true });
            getId('stageTimeStrangeness').textContent = format(player.time.stage, { type: 'time' });
            if (vacuum) { getId('strange1Gain').textContent = format(global.strangeInfo.strangeGain[1], { padding: true }); }
            if (interstellar || active === Math.min(player.stage.current, 5)) {
                const peak = player.stage.peak;
                getId('strangePeak').dataset.title = `Time since peak: ${format(peak[1] === 0 ? 0 : player.time.stage - peak[1], { type: 'time' })}\n(Max time since peak: ${format(peak[1] === 0 ? 0 : Math.max(peak[2], player.time.stage - peak[1]), { type: 'time' })})`;
                getQuery('#strangePeak > span').textContent = format(interstellar || peak[1] === 0 ? peak[0] : mainGain / peak[1], { type: 'income' });
                getId('strangePeakAt').textContent = format(peak[1], { type: 'time' });
            }
            if (getId('strange1EffectsMain').style.display !== 'none') {
                const information = global.strangeInfo.strangeletsInfo;
                const canReset = stageResetCheck(5);
                getId('strange1Effect1Stat0').textContent = `${format(information[0] * 100, { padding: true })}% of current${vacuum ? '' : ' Interstellar'} Strange quarks rate`;
                getId('strange1Effect1Stat1').textContent = `Which is equal to ${format(canReset ? information[0] * global.strangeInfo.strangeGain[0] / player.time.stage : 0, { type: 'income' })}${player.progress.main >= 19 ? ', not affected by global speed' : ''}`;
                getId('strange1Effect2Stat').textContent = format(information[1], { padding: true });
            }
            if (getId('strange0EffectsMain').style.display !== 'none') {
                const stageBoost = global.strangeInfo.stageBoost;

                getId('strange0Effect1Stat').textContent = format(player.strangeness[1][6] >= 1 ? stageBoost[1] : 1, { padding: true });
                getId('strange0Effect2Stat').textContent = format(player.strangeness[2][6] >= 1 ? stageBoost[2] : 1, { padding: true });
                getId('strange0Effect3Stat').textContent = format(player.strangeness[3][7] >= 1 ? stageBoost[3] : 1, { padding: true });
                getId('strange0Effect4Stat').textContent = format(player.strangeness[4][7] >= 1 ? stageBoost[4] : 1, { padding: true });
                getId('strange0Effect5Stat').textContent = format(player.strangeness[5][7] >= 1 ? stageBoost[5] : 1, { padding: true });
            }
            for (let s = 1; s < global.strangenessInfo.length; s++) {
                for (let i = 0; i < global.strangenessInfo[s].maxActive; i++) { visualUpdateResearches(i, s, 'strangeness'); }
            }
            getUpgradeDescription('strangeness');
        } else if (subtab === 'Milestones') {
            const time = player.time[challenge === 0 && player.toggles.supervoid ? 'vacuum' : 'stage'];
            const noTime = vacuum ? time > global.challengesInfo[0].time : (challenge === 1 || player.tree[0][4] < 1);
            for (let s = 1; s < global.milestonesInfo.length; s++) {
                const info = global.milestonesInfo[s];
                for (let i = 0; i < info.maxActive; i++) {
                    getId(`milestone${i + 1}Stage${s}Current`).textContent = format(info.progress[i](), { padding: true });
                    getId(`milestone${i + 1}Stage${s}Required`).textContent = !vacuum && player.milestones[s][i] >= info.scaling[i].length ? 'Maxed' :
                        noTime && (vacuum || time > info.reward[i]) ? 'No time' : format(info.need[i], { padding: true });
                }
            }
            getUpgradeDescription('milestones');
        }
    } else if (tab === 'inflation') {
        if (subtab === 'Matter') {
            if (getId('cosmon2InfoMain').style.display !== 'none') {
                let production = assignBuildingsProduction.verse1() * global.inflationInfo.globalSpeed;
                const softcap = Math.max(production * 600, 1);
                const current = player.cosmon[2].current;
                getId('cosmon2InfoSoft').textContent = format(0.5);
                getId('cosmon2InfoStart').textContent = format(softcap, { padding: true });
                getId('cosmon2InfoPre').textContent = format(production, { padding: true });
                if (current >= softcap) { production = ((current / softcap) ** 2 + production / softcap) ** 0.5 * softcap - current; }
                getId('cosmon2InfoPost').textContent = format(production, { padding: true });
            }
            getQuery('#cosmon0 p').textContent = format(player.cosmon[0].current, { padding: 'exponent' });
            getQuery('#cosmon1 p').textContent = format(player.cosmon[1].current, { padding: true });
            getQuery('#cosmon2 p').textContent = format(player.cosmon[2].current, { padding: true });
            getId('inflatonGainTrue').textContent = format((!vacuum && player.tree[1][9] < 1 ? player.verses[0].true[0] : calculateEffects.trueVerses()) + 1, { padding: 'exponent' });
            getId('endTime').textContent = format(player.time.end, { type: 'time' });
            const cosmonGain = calculateEffects.cosmonGain();
            getQuery('#cosmonGain > span').textContent = format(cosmonGain, { padding: true });
            getQuery('#cosmonRate > span').textContent = format(cosmonGain / player.time.end, { type: 'income' });
            getId('cosmonPeak').textContent = format(player.inflation.peak[0], { type: 'income' });
            getId('cosmonPeakAt').textContent = format(player.inflation.peak[1], { type: 'time' });
            for (let s = 0; s < global.treeInfo.length; s++) {
                for (let i = 0; i < global.treeInfo[s].name.length; i++) { visualUpdateResearches(i, s, 'inflation'); }
            }
            getUpgradeDescription('inflation');
        }
    } else if (tab === 'settings') {
        if (subtab === 'Settings') {
            const exportRewardId = getId('exportReward');
            const exportReward = player.time.export;
            if (challenge === null && exportReward[0] >= 0) {
                const conversion = Math.min(exportReward[0] / 43200_000, 1);
                const claimPer = player.inflation.ends[0] >= 1 ? 1 : 2.5;
                let innerHTML = `Current reward is <span class="greenText">${format((exportReward[1] / claimPer + 1) * conversion, { padding: true })}</span> Strange quarks`;
                let titleText = format((exportReward[1] / claimPer + 1) / 43200, { type: 'income' }).replace(' ', ' Strange quarks ');
                if (exportReward[2] > 0 || (vacuum ? player.strangeness[5][8] >= 1 : (player.strangeness[6][3] >= 1 && player.tree[0][4] >= 1 && player.tree[1][9] >= 1))) {
                    innerHTML += `, <span class="greenText">${format(exportReward[2] / claimPer * conversion, { padding: true })}</span> Strangelets`;
                    titleText += `\n${format(exportReward[2] / claimPer / 43200, { type: 'income' }).replace(' ', ' Strangelets ')}`;
                }
                if (player.inflation.ends[1] >= 1) {
                    innerHTML += `, <span class="darkvioletText">${format(exportReward[3] / 5 * conversion, { padding: true })}</span> Cosmons`;
                    titleText += `\n${format(exportReward[3] / 216000, { type: 'income' }).replace(' ', ' Cosmons ')}`;
                }
                assignInnerHTML(exportRewardId, innerHTML);
                exportRewardId.dataset.title = titleText;
            } else {
                assignInnerHTML(exportRewardId, 'Current reward is <span class="redText">disabled</span>');
                exportRewardId.dataset.title = `Disabled due to ${exportReward[0] < 0 ? `time travel for ${format(-exportReward[0] / 1000, { type: 'time' })}` : 'being inside Challenge'}`;
            }
            getId('warpButton').textContent = `${globalSave.developerMode ? 'Dev' : Math.floor(player.time.offline / (60_000 * Math.min(7 - player.tree[0][5], 6)))} Warps`;
            if (global.lastSave >= 1000) { getId('isSaved').textContent = `${format(global.lastSave / 1000, { type: 'time' })} ago`; }
        } else if (subtab === 'Stats') {
            const buildingsM = player.buildings;
            getId('firstPlayAgo').textContent = format((player.time.updated - player.time.started) / 1000, { type: 'time' });
            getId('onlineTotal').textContent = format(player.time.online / 1000, { type: 'time' });
            getQuery('#offlineStorage > span').textContent = format(player.time.offline / 1000, { type: 'time' });
            getQuery('#stageResets > span').textContent = format(player.stage.resets, { padding: 'exponent' });
            getQuery('#vacuumResets > span').textContent = format(player.inflation.resets);
            getQuery('#endResets > span').textContent = format(player.inflation.ends[0], { padding: 'exponent' });
            getId('endResetsType2').textContent = format(player.inflation.ends[1], { padding: 'exponent' });
            getId('endResetsType3').textContent = format(player.inflation.ends[2], { padding: 'exponent' });
            getQuery('#universesExtraStats > span').textContent = format(player.verses[0].highest, { padding: 'exponent' });
            getQuery('#trueUniversesLow > span:not(.aprilLightness)').textContent = player.inflation.ends[1] >= 1 ? format(player.verses[0].lowest[0]) : 'Infinity';
            getQuery('#vacuumTime > span').textContent = format(player.time.vacuum, { type: 'time' });
            getId('vacuumTime').dataset.title = `In-game time: ${format(player.inflation.time, { type: 'time' })}`;

            const exportReward = player.time.export;
            const claimPer = player.inflation.ends[0] >= 1 ? 1 : 2.5;
            assignInnerHTML('#exportQuarksMax', `<span class="whiteText">${format((exportReward[1] / claimPer + 1), { padding: true })}</span>${claimPer !== 1 ? ` (<span class="whiteText">${format(exportReward[1], { padding: true })}</span>)` : ''}`);
            assignInnerHTML('#exportStrangeletsMax > span', `<span class="whiteText">${format(exportReward[2] / claimPer, { padding: true })}</span>${claimPer !== 1 ? ` (<span class="whiteText">${format(exportReward[2], { padding: true })}</span>)` : ''}`);
            assignInnerHTML('#exportCosmonMax > span', `<span class="whiteText">${format(exportReward[3] / 5, { padding: true })}</span> (<span class="whiteText">${format(exportReward[3], { padding: true })}</span>)`);
            getId('exportTimeToMax').textContent = format(43200 - exportReward[0] / 1000, { type: 'time' });
            const indexVS = vacuum ? 0 : 1;
            if (vacuum) {
                buildingsM[2][0].reset.setValue(buildingsM[1][5].reset).divide(6.02214076e23);
                buildingsM[2][0].total[indexVS].setValue(buildingsM[1][5].total[indexVS]).divide(6.02214076e23);
                buildingsM[3][0].total[indexVS].setValue(buildingsM[1][0].total[indexVS]).multiply(1.78266192e-33);
            }
            for (let s = 1; s <= 6; s++) {
                if (s === 5) { continue; }
                getId(`building0S${s}StatReset`).textContent = format(buildingsM[s][0].reset, { padding: true });
                getId(`building0S${s}StatTotal`).textContent = format(buildingsM[s][0].total[indexVS], { padding: true });
            }
            getId('building5S1StatReset').textContent = format(buildingsM[1][vacuum ? 5 : 3].reset, { padding: true });
            getId('building5S1StatTotal').textContent = format(buildingsM[1][vacuum ? 5 : 3].total[indexVS], { padding: true });
            getId('building1S2StatReset').textContent = format(buildingsM[2][1].reset, { padding: true });
            getId('building1S2StatTotal').textContent = format(buildingsM[2][1].total[indexVS], { padding: true });
            getId('building3S5StatReset').textContent = format(global.mergeInfo.galaxies, { padding: 'exponent' });
            getId('building3S5StatTotal').textContent = format(buildingsM[5][3].total[indexVS], { padding: 'exponent' });
            getQuery('#strange0StatVacuum > span').textContent = format(player.strange[0].vacuum, { padding: true });
            getId('strange0StatTotal').textContent = format(player.strange[0].total[indexVS], { padding: true });
            getQuery('#strange1StatVacuum > span').textContent = format(player.strange[1].vacuum, { padding: true });
            getId('strange1StatTotal').textContent = format(player.strange[1].total[indexVS], { padding: true });
            getId('verse0StatTotal').textContent = format(player.verses[0].total, { padding: 'exponent' });
            getId('verse1StatTotal').textContent = format(player.verses[1].total, { padding: 'exponent' });
            getId('cosmon0StatTotal').textContent = format(player.cosmon[0].total, { padding: 'exponent' });
            getId('cosmon1StatTotal').textContent = format(player.cosmon[1].total, { padding: true });
            getId('cosmon2StatTotal').textContent = format(player.cosmon[2].total, { padding: true });
            if (active === 1) {
                const info = global.dischargeInfo;
                getQuery('#dischargeStat > span').textContent = format(info.total, { padding: 'exponent' });
                getId('dischargeStatTrue').textContent = ` [${format(player.discharge.current, { padding: 'exponent' })}]`;
                getId('dischargeScaleStat').textContent = format(info.scaling);
                getId('effectiveEnergyStat').textContent = format(calculateEffects.effectiveEnergy(), { padding: true });
                for (let s = 1; s < (vacuum ? 6 : 2); s++) {
                    const energyType = info.energyType[s];
                    getId(`energyGainStage${s}Total`).textContent = format(info.energyStage[s], { padding: 'exponent' });
                    for (let i = 1; i < global.buildingsInfo.maxActive[s]; i++) {
                        const index = i + (vacuum ? 0 : 2);
                        getId(`energyGainStage${s}Build${index}Cur`).textContent = format(energyType[i] * buildingsM[s][i].true, { padding: 'exponent' });
                        getId(`energyGainStage${s}Build${index}Per`).textContent = format(energyType[i]);
                    }
                }
            } else if (active === 2) {
                getQuery('#dropsThisStage > span').textContent = format(buildings[1].stage, { padding: true });
                const clouds = calculateEffects.clouds(true) / calculateEffects.clouds();
                getQuery('#cloudStat > span').textContent = format(clouds, { padding: true });
                const rainNow = calculateEffects.S2Extra1(player.researchesExtra[2][1]);
                const rainAfter = calculateEffects.S2Extra1(player.researchesExtra[2][1], true);
                const rain = rainAfter / rainNow;
                const storm = calculateEffects.S2Extra2(rainAfter) / calculateEffects.S2Extra2(rainNow);
                getQuery('#rainStat > span').textContent = format(rain, { padding: true });
                getQuery('#stormStat > span').textContent = format(storm, { padding: true });
                getId('cloudEffectTotal').textContent = format(clouds * rain * storm, { padding: true });
                if (player.progress.main < (vacuum ? 17 : 11)) { getId('building1S2StatTotal').textContent = format(buildings[1].stage, { padding: true }); }
            } else if (active === 3) {
                getId('currentRank').textContent = format(global.accretionInfo.effective, { padding: 'exponent' });
                getId('currentRankTrue').textContent = ` [${format(player.accretion.rank, { padding: 'exponent' })}]`;
                getQuery('#rankScaleStat > span').textContent = format(1e24, { padding: true });
            } else if (active === 4) {
                getQuery('#stardustThisStage > span').textContent = format(buildings[0].stage, { padding: true });
                getId('trueStarsStat').textContent = format(global.collapseInfo.trueStars, { padding: 'exponent' });
                if (player.strangeness[4][4] < 3) {
                    let mass = calculateEffects.mass(true) / calculateEffects.mass();
                    getQuery('#solarMassStat > span').textContent = format(mass, { padding: true });
                    if (player.strangeness[4][4] < 2) {
                        const starProd = global.buildingsInfo.producing[4];
                        const restProd = new Overlimit(starProd[1]).allPlus(starProd[3], starProd[4], starProd[5]);
                        const star0 = new Overlimit(starProd[2]).multiply(calculateEffects.star[0](true) / global.collapseInfo.starEffect[0]).plus(restProd).divide(restProd.plus(starProd[2])).replaceNaN(1).toNumber();
                        const star1 = calculateEffects.star[1](true) / global.collapseInfo.starEffect[1];
                        const star2 = calculateEffects.star[2](true) / global.collapseInfo.starEffect[2];
                        const gamma = calculateEffects.S4Research4(true) / calculateEffects.S4Research4();
                        getQuery('#star1Stat > span').textContent = format(star0, { padding: true });
                        getQuery('#star2Stat > span').textContent = format(star1, { padding: true });
                        getQuery('#star3Stat > span').textContent = format(star2, { padding: true });
                        getQuery('#gammaRayStat > span').textContent = format(gamma, { padding: true });
                        mass *= star0 * star1 * star2 * gamma;
                    }
                    const quasar = (1 + (calculateEffects.S5Upgrade2(true) - calculateEffects.S5Upgrade2()) / global.mergeInfo.base) ** buildingsM[5][3].true;
                    getQuery('#quasarStat > span').textContent = format(quasar, { padding: true });
                    getId('starTotal').textContent = format(mass * (quasar ** 2), { padding: true });
                }
            } else if (active === 5) {
                getQuery('#galaxyBase > span').textContent = format(global.mergeInfo.base, { padding: true });
                if (vacuum || (challenge === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1)) {
                    let base = ((buildings[3].true / Math.max(buildings[1].current.toNumber(), 1) + 1) * (buildings[3].true / Math.max(buildings[2].current.toNumber(), 1) + 1)) ** 0.5 * (buildings[3].true / (global.mergeInfo.galaxies + 1) + 1);
                    getQuery('#mergeBaseStat > span').textContent = format(base, { padding: true });
                    const after = calculateEffects.reward[0](true);
                    const reward1 = after / calculateEffects.reward[0]();
                    const reward2 = calculateEffects.reward[0](true, calculateEffects.reward[1](true)) / after;
                    getQuery('#merge1Stat > span').textContent = format(reward1, { padding: true });
                    getQuery('#merge2Stat > span').textContent = format(reward2, { padding: true });
                    base *= reward1 * reward2;
                    getId('mergeTotal').textContent = format(base, { padding: true });
                }
            } else if (active === 6) {
                if (player.strangeness[6][3] >= 1) {
                    assignResetInformation.newFluid();
                    const post = calculateEffects.darkFluid(true);
                    const base = post / global.inflationInfo.fluidEffect;
                    getQuery('#darkFluidStat > span:not(.aprilLight)').textContent = format(base, { padding: true });
                    const quint = (calculateEffects.effectiveDarkEnergy(post) / calculateEffects.effectiveDarkEnergy()) ** (player.researchesExtra[6][3] / 40);
                    getQuery('#quintessenceStat > span').textContent = format(quint, { padding: true });
                    getId('nucleationTotal').textContent = format(base * quint, { padding: true });

                    getId('effectiveDarkEnergyStat').textContent = format(calculateEffects.effectiveDarkEnergy(), { padding: true });
                    const energyType = global.dischargeInfo.energyType[6];
                    for (let i = 1; i < energyType.length; i++) {
                        getId(`energyGainStage6Build${i}Cur`).textContent = format(energyType[i] * buildings[i].true, { padding: 'exponent' });
                        getId(`energyGainStage6Build${i}Per`).textContent = format(energyType[i]);
                    }
                }
            }
        }
    }

    const hoverText = specialHTML.hoverText;
    if (hoverText !== null) { hoverText(); }
};

export const visualUpdate = (ignoreOffline = false) => {
    if (global.offline.active && !ignoreOffline) { return; }
    checkProgress();
    const { upgrades, strangeness } = player;
    const tab = global.tabs.current;
    const subtab = global.tabs[tab].current;
    const active = player.stage.active;
    const vacuum = player.inflation.vacuum;
    const highest = player.progress.main;
    const forceShow = globalSave.toggles[12] && highest >= 17;

    if (player.time.excess < -1_000) { errorNotify(`Negative time detected, game is auto paused for ${format(-player.time.excess / 1000, { type: 'time' })}\nCan reload game to move it into Offline storage instead`, 'Negative time detected'); }
    if (!globalSave.toggles[4]) {
        let anyUnlocked = false;
        for (let i = 0; i < globalSave.resources.length; i++) {
            const unlocked = specialHTML.globalResources[globalSave.resources[i] as keyof typeof specialHTML.globalResources].unlock();
            getId(`globalStat${i + 1}`).style.display = unlocked ? '' : 'none';
            if (!anyUnlocked) { anyUnlocked = unlocked; }
        }
        getId('globalStats').style.display = anyUnlocked ? '' : 'none';
    } {
        let showReset1 = tab === 'stage' ? subtab === 'Structures' : (tab === 'upgrade' || tab === 'Elements');
        if (globalSave.toggles[1]) { getId('ElementsTabBtn').style.display = upgrades[4][1] === 1 ? '' : 'none'; }
        if (active === 1) {
            if (upgrades[1][5] !== 1) { showReset1 = false; }
        } else if (active === 2) {
            getId('footerStat3').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none';
            if (upgrades[2][2] !== 1) { showReset1 = false; }
        } else if (active === 4) {
            getId('resetExtraFooter').style.display = player.researchesExtra[5][0] >= 1 ? '' : 'none';
            if (upgrades[4][0] !== 1) { showReset1 = false; }
        } else if (active === 5) {
            getId('resetExtraFooter').style.display = tab === 'stage' && subtab === 'Structures' ? '' : 'none';
            if (upgrades[5][3] !== 1) { showReset1 = false; }
        } else if (active === 6) {
            getId('footerStat2').style.display = upgrades[6][0] === 1 || (forceShow && highest >= 23 && strangeness[6][3] >= 1) ? '' : 'none';
            getId('footerStat3').style.display = upgrades[6][0] === 1 || (forceShow && highest >= 23 && strangeness[6][3] >= 1) ? '' : 'none';
            getId('resetExtraFooter').style.display = tab === 'stage' && subtab === 'Structures' && upgrades[5][3] === 1 ? '' : 'none';
            if (upgrades[6][0] !== 1) { showReset1 = false; }
        }
        getId('reset2Footer').style.display = tab === 'inflation' ? '' : 'none';
        getId('reset1Footer').style.display = tab === 'strangeness' ? '' : 'none';
        getId('reset0Footer').style.display = showReset1 ? '' : 'none';
        getId('exitFooter').style.display = player.challenges.active !== null ? '' : 'none';
        if (highest < 20) {
            if (highest < 1) { getId('footerStat2').style.display = 'none'; }
            if (highest < 16 && (vacuum || highest < 2)) { getId('reset1Footer').style.display = 'none'; }
            if (highest < 17 && (!vacuum || player.stage.current < 2)) { getId('globalStats').style.display = 'none'; }
            getId('reset2Footer').style.display = 'none';
        }
        if (highest >= 15 && player.challenges.supervoid[1] < 1 && global.debug.supervoid !== player.cosmon[0].total) {
            global.debug.supervoid = player.cosmon[0].total;
            if (global.debug.supervoid >= 2) { Notify("Click the underlined 'Void' button in the 'Advanced' subtab to toggle the 'Supervoid'"); }
        }
    }
    if (specialHTML.bigWindow === 'hotkeys') {
        getId('warpHotkey').style.display = player.challenges.supervoid[3] >= 4 || globalSave.developerMode ? '' : 'none';
        if (highest < 23) {
            if (highest < 3) {
                getId('autoTogglesHeader').style.display = player.ASR[1] >= 1 ? '' : 'none';
                getId('toggleStructureHotkey').style.display = player.ASR[1] >= 1 ? '' : 'none';
                getId('toggleAllHotkey').style.display = player.ASR[1] >= 1 ? '' : 'none';
            }
            if (highest < 17) {
                getId('toggleUpgradesHotkey').style.display = player.researchesAuto[0] >= 1 ? '' : 'none';
                getId('dischargeHotkey').style.display = (!vacuum && highest >= 11) || upgrades[1][5] === 1 ? '' : 'none';
                getId('vaporizationHotkey').style.display = (!vacuum && highest >= 11) || upgrades[2][2] === 1 ? '' : 'none';
                getId('rankHotkey').style.display = (!vacuum && highest >= 11) || global.stageInfo.activeAll.includes(3) ? '' : 'none';
                getId('collapseHotkey').style.display = (!vacuum && highest >= 11) || upgrades[4][0] === 1 ? '' : 'none';
            }
            if (highest < 18) {
                getId('toggleStageHotkey').style.display = strangeness[5][6] >= 1 ? '' : 'none';
                getId('toggleDischargeHotkey').style.display = strangeness[1][4] >= 1 ? '' : 'none';
                getId('toggleVaporizationHotkey').style.display = strangeness[2][4] >= 1 ? '' : 'none';
                getId('toggleRankHotkey').style.display = strangeness[3][4] >= 1 ? '' : 'none';
                getId('toggleCollapseHotkey').style.display = strangeness[4][4] >= 1 ? '' : 'none';
                getId('galaxyHotkey').style.display = (vacuum ? strangeness[5][3] >= 1 : player.milestones[4][1] >= 8) ? '' : 'none';
                getId('mergeHotkey').style.display = upgrades[5][3] === 1 ? '' : 'none';
            }
            getId('nucleationHotkey').style.display = upgrades[6][0] === 1 ? '' : 'none';
        }
    } else if (specialHTML.bigWindow === 'globalStats') {
        if (highest < 23) { getId('dark_energy').style.display = upgrades[6][0] === 1 ? '' : 'none'; }
    }

    if (tab === 'stage') {
        if (subtab === 'Structures') {
            const buildings = player.buildings[active];
            const buildingsToggle = player.toggles.buildings[active];
            const ASR = player.ASR[active];

            getId('exportMaxed').style.display = !globalSave.developerMode && player.time.export[0] >= 43200_000 ? '' : 'none';
            let anyON = buildingsToggle[1];
            let anyOFF = false;
            const disabledIDs: HTMLElement[] = [];
            const conditions: boolean[] = [];
            for (let i = 1; i < global.buildingsInfo.maxActive[active]; i++) {
                getId(`building${i}True`).style.display = buildings[i].current.notEqual(buildings[i].true) ? '' : 'none';
                getId(`building${i}Btn`).tabIndex = ASR >= i && buildingsToggle[i] ? -1 : 0;
                disabledIDs.push(getId(`toggleBuilding${i}`));
                conditions.push(ASR >= i);

                if (!anyON) { anyON = buildingsToggle[i]; }
                if (!anyOFF) { anyOFF = !buildingsToggle[i]; }
            }
            const toggleHTML = getId('toggleAll');
            toggleHTML.style.color = anyON ? 'var(--green-text)' : '';
            toggleHTML.style.borderColor = anyON ? '#228b22' : '';
            toggleHTML.textContent = anyON ? (anyOFF ? 'Few ON' : 'All ON') : 'All OFF';

            if (!vacuum) { getQuery('#stageRewardNew > span:last-of-type').textContent = global.strangeInfo.name[active === 6 && player.tree[1][9] >= 1 ? 1 : 0]; }
            if (active === 1) {
                getId('reset0Main').style.display = forceShow || upgrades[1][5] === 1 ? '' : 'none';
                getId('building2').style.display = forceShow || buildings[2].created || buildings[1].true >= (vacuum ? 5 : 18) ? '' : 'none';
                getId('building3').style.display = forceShow || buildings[3].created || buildings[2].true >= 2 ? '' : 'none';
                if (vacuum) {
                    getId('building4').style.display = forceShow || buildings[4].created || buildings[3].true >= 18 || upgrades[1][2] === 1 ? '' : 'none';
                    getId('building5').style.display = forceShow || buildings[5].created || buildings[4].true >= 2 ? '' : 'none';
                }
                getId('stageInfo').style.display = forceShow || upgrades[1][5] === 1 ? '' : 'none';
                getId('tritiumEffect').style.display = forceShow || upgrades[1][8] === 1 ? '' : 'none';
                getId('energySpent').style.display = (player.challenges.supervoid[3] < 5 && player.accretion.rank < 6) || strangeness[1][9] < 1 || player.discharge.energy !== global.dischargeInfo.energyTrue ? '' : 'none';
                getId('autoWaitMain').style.display = player.tree[1][8] < 1 ? '' : 'none';
            } else if (active === 2) {
                const drops = buildings[1].stage;
                getId('reset0Main').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none';
                getId('building2').style.display = forceShow || drops.moreOrEqual(400) || buildings[1].true >= 90 ? '' : 'none';
                getId('building3').style.display = forceShow || drops.moreOrEqual(8e6) ? '' : 'none';
                getId('building4').style.display = forceShow || drops.moreOrEqual(8e17) ? '' : 'none';
                getId('building5').style.display = forceShow || drops.moreOrEqual(8e22) ? '' : 'none';
                getId('cloudEffect').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none';
                getId('vaporizationBoostTotal').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none';
                getId('autoWaitMain').style.display = player.tree[1][8] < 2 ? '' : 'none';
                if (vacuum) {
                    getId('building6').style.display = forceShow || drops.moreOrEqual(2e25) ? '' : 'none';
                } else { getId('stageInfo').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none'; }
            } else if (active === 3) {
                getId('building2').style.display = forceShow || buildings[2].created || upgrades[3][2] === 1 ? '' : 'none';
                getId('building3').style.display = forceShow || buildings[3].created || upgrades[3][4] === 1 ? '' : 'none';
                getId('building4').style.display = forceShow || buildings[4].created || upgrades[3][8] === 1 ? '' : 'none';
                getId('dustSoftcap').style.display = global.accretionInfo.softcap !== 1 ? '' : 'none';
                getId('autoWaitMain').style.display = player.tree[1][8] < 3 ? '' : 'none';
                if (vacuum) {
                    getId('building5').style.display = forceShow || buildings[5].created || upgrades[3][11] === 1 ? '' : 'none';
                    getId('dustCap').style.display = player.researchesExtra[3][5] < 1 ? '' : 'none';
                    getId('submersionBoost').style.display = forceShow || player.researchesExtra[1][2] >= 2 ? '' : 'none';
                } else {
                    getId('buildings').style.display = forceShow || player.accretion.rank >= 1 ? '' : 'none';
                    getId('stageInfo').style.display = global.accretionInfo.softcap !== 1 ? '' : 'none';
                }
                updateRankInfo();
            } else if (active === 4) {
                getId('reset0Main').style.display = forceShow || upgrades[4][0] === 1 ? '' : 'none';
                getId('specials').style.display = forceShow || buildings[2].created ? '' : 'none';
                getId('special2').style.display = forceShow || buildings[3].created ? '' : 'none';
                getId('special3').style.display = forceShow || buildings[4].created ? '' : 'none';
                getId('building2').style.display = forceShow || player.researchesExtra[4][0] >= 1 ? '' : 'none';
                getId('building3').style.display = forceShow || player.researchesExtra[4][0] >= 2 ? '' : 'none';
                getId('building4').style.display = forceShow || player.researchesExtra[4][0] >= 3 ? '' : 'none';
                getId('star1Effect').style.display = forceShow || buildings[2].created ? '' : 'none';
                getId('star2Effect').style.display = forceShow || buildings[3].created ? '' : 'none';
                getId('star3Effect').style.display = forceShow || buildings[4].created ? '' : 'none';
                getId('collapseBoostTotal').style.display = strangeness[4][4] < 3 && (forceShow || upgrades[4][0] === 1) ? '' : 'none';
                getId('autoWaitMain').style.display = player.tree[1][8] < 4 ? '' : 'none';
                if (vacuum) {
                    getId('building5').style.display = (forceShow || player.elements[26] >= 1) && (player.tree[1][9] >= 1 || player.challenges.active !== 0) ? '' : 'none';
                    getId('mainCap').style.display = forceShow || upgrades[4][0] === 1 ? '' : 'none';
                }
                setRemnants();
            } else if (active === 5) {
                const showMerge = upgrades[5][3] === 1 || (forceShow && (vacuum ? strangeness[3][9] >= 1 : player.milestones[5][1] >= 8));
                const stable = vacuum || (player.challenges.active === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1);
                getId('reset0Main').style.display = showMerge ? '' : 'none';
                getId('specials').style.display = stable && player.researchesExtra[5][1] >= 1 ? '' : 'none';
                getId('mergeEffects').style.display = stable && player.researchesExtra[5][1] >= 1 ? '' : 'none';
                getId('mergeBoostTotal').style.display = stable && showMerge ? '' : 'none';
                if (stable) {
                    getId('special2').style.display = player.researchesExtra[5][4] >= 1 ? '' : 'none';
                    getId('merge2Effect').style.display = player.researchesExtra[5][4] >= 1 ? '' : 'none';
                }
                if (vacuum) {
                    const unlocked = player.challenges.stability >= 4 && player.challenges.active === null;
                    getId('mergeSwap').style.display = unlocked ? '' : 'none';
                    getId('mergeTrue').style.display = !unlocked || !global.sessionToggles[2] ? '' : 'none';
                    getId('mergeFalse').style.display = unlocked && global.sessionToggles[2] ? '' : 'none';
                } else {
                    const inStability = player.challenges.active === 1;
                    getId('mergeTrue').style.display = (inStability ? stable : stable && global.sessionToggles[2]) ? '' : 'none';
                    getId('mergeFalse').style.display = (inStability ? !stable : !stable || !global.sessionToggles[2]) ? '' : 'none';
                    getId('mergeSwap').style.display = !inStability && stable ? '' : 'none';
                    getId('buildings').style.display = player.milestones[2][0] >= 7 || player.milestones[3][0] >= 7 ? '' : 'none';
                    getId('building1').style.display = player.milestones[2][0] >= 7 ? '' : 'none';
                    getId('building2').style.display = player.milestones[3][0] >= 7 ? '' : 'none';
                }
                const galaxy = player.researchesExtra[5][0] >= 1 || (forceShow && (vacuum || player.milestones[4][1] >= 8) && strangeness[5][3] >= 1);
                getId('building3').style.display = galaxy ? '' : 'none';
                getId('mainCapPostS5').style.display = strangeness[4][4] < 2 && galaxy ? '' : 'none';
                getId('collapseBoostTotalS5').style.display = strangeness[4][4] < 3 ? '' : 'none';
                getId('timeSinceGalaxy').style.display = galaxy ? '' : 'none';
                getId('autoWaitMain').style.display = player.tree[1][8] < 4 ? '' : 'none';
            } else if (active === 6) {
                getId('verse0Btn').tabIndex = player.verses[0].current >= 21 && player.toggles.verses[0] ? -1 : 0;
                const toggleVerse0 = getId('toggleVerse0');
                disabledIDs.push(toggleVerse0);
                conditions.push(player.verses[0].current >= 21);
                toggleVerse0.style.display = player.progress.universe >= 21 ? '' : 'none';
                const stable = vacuum || (player.challenges.active === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1);
                const forceShowDark = forceShow && highest >= 23 && strangeness[6][3] >= 1;
                getId('reset0Main').style.display = forceShowDark || upgrades[6][0] === 1 ? '' : 'none';
                getId('building1').style.display = forceShowDark || upgrades[6][0] === 1 || player.researches[6][0] >= 6 ? '' : 'none';
                getId('darkEnergySpent').style.display = upgrades[6][0] === 1 ? '' : 'none';
                getId('nucleationBoostTotal').style.display = forceShowDark || upgrades[6][0] === 1 ? '' : 'none';
                getId('mergeScore').style.display = stable && (player.researchesExtra[5][0] >= 1 || (forceShow && (vacuum || player.milestones[4][1] >= 8) && strangeness[5][3] >= 1)) ? '' : 'none';
                getId('mergeResets').style.display = stable && (upgrades[5][3] === 1 || (forceShow && (vacuum ? strangeness[3][9] >= 1 : player.milestones[5][1] >= 8))) ? '' : 'none';
                if (stable) {
                    const maxResets = calculateEffects.mergeMaxResets(true);
                    getId('mergeScore1').style.display = player.researchesExtra[5][1] >= 1 ? '' : 'none';
                    getId('mergeScore2').style.display = player.researchesExtra[5][4] >= 1 ? '' : 'none';
                    getQuery('#mergeResets > span').style.color = `var(--${player.merge.resets >= calculateEffects.mergeMaxResets(true) ? 'green' : 'red'}-text)`;
                    getId('mergeResetsSafe').style.display = maxResets !== calculateEffects.mergeMaxResets() ? '' : 'none';
                }
            }
            for (let i = 0; i < disabledIDs.length; i++) { disabledIDs[i].classList[conditions[i] ? 'remove' : 'add']('notUnlocked'); }
            if (globalSave.SRSettings[0]) {
                for (let i = 0; i < disabledIDs.length; i++) { disabledIDs[i].ariaReadOnly = `${conditions[i]}`; }
            }
            if (highest < 17) {
                if (highest < 3) { getId('toggleAll').style.display = ASR >= 1 ? '' : 'none'; }
                if (highest < 5) { getId('autoWaitMain').style.display = 'none'; }
                if (highest < 11 || vacuum) { getId('exportMaxed').style.display = 'none'; } //highest < 17
                if (active === 1) {
                    getId('resets').style.display = (!vacuum && highest >= 2) || upgrades[1][5] === 1 ? '' : 'none';
                } else if (active === 2) {
                    if (vacuum) { getId('resets').style.display = upgrades[2][2] === 1 ? '' : 'none'; }
                } else if (active === 4) {
                    if (vacuum) { getId('resets').style.display = upgrades[4][0] === 1 ? '' : 'none'; }
                } else { getId('resets').style.display = ''; }
                for (let i = 1; i < global.buildingsInfo.maxActive[active]; i++) {
                    getId(`toggleBuilding${i}`).style.display = ASR >= i || (!vacuum && highest >= 11) ? '' : 'none';
                }
            }
        } else if (subtab === 'Advanced') {
            (getId('challengeName') as HTMLButtonElement).disabled = global.lastChallenge[0] === 1 ? !global.april.natural && globalSave.theme !== 'Quantum' && !global.april.clickedQ :
                global.lastChallenge[0] === 2 ? !global.april.natural && !global.april.lightness : global.lastChallenge[0] !== 0;
            getId('voidRewardsHead').style.display = global.lastChallenge[0] === 0 ? '' : 'none';
            getId('voidRewards').style.display = global.lastChallenge[0] === 0 ? '' : 'none';
            getId('challengeRewards').style.display = (global.lastChallenge[0] === 0 ? global.april.ultravoid === null : (global.lastChallenge[0] !== 1 || !global.april.quantum)) ? '' : 'none';
            getId('stabilityRewardsHead').style.display = global.lastChallenge[0] === 1 ? '' : 'none';
            if (global.lastChallenge[0] === 1) {
                const unlocked = player.tree[1][9] >= 1 || player.toggles.stability;
                getId('stabilityModeSwap').style.display = unlocked ? '' : 'none';
                const head = getQuery('#stabilityRewardsHead > button:last-of-type') as HTMLButtonElement;
                head.textContent = `${player.toggles.stability ? 'Stable Universes' : 'Completions'} rewards:`;
                head.disabled = !unlocked;
            }
            getId('darknessTierMain').style.display = global.lastChallenge[0] === 2 ? '' : 'none';
            getId('autoChallengeExit').style.display = strangeness[5][6] >= (vacuum ? 1 : 2) ? '' : 'none';
            getId('maxImprovedOffline').style.display = player.challenges.supervoid[3] >= 4 ? '' : 'none';
            (getQuery('#maxImprovedOffline > input') as HTMLInputElement).readOnly = player.challenges.active !== null;
            if (highest < 24) {
                if (highest < 20) {
                    if (global.lastChallenge[0] === 0) { (getId('challengeName') as HTMLButtonElement).disabled = !player.toggles.supervoid; }
                }
                if (highest < 22) { getId('challengeRewards').style.display = global.lastChallenge[0] !== 1 ? '' : 'none'; }
                if (global.lastChallenge[0] === 0) {
                    getId('voidReward2').style.display = player.progress.void[1] >= 3 ? '' : 'none';
                    getId('voidReward3').style.display = player.progress.void[1] >= 2 ? '' : 'none';
                    getId('voidReward4').style.display = player.progress.void[3] >= 5 ? '' : 'none';
                    getId('voidReward5').style.display = player.progress.void[4] >= 5 ? '' : 'none';
                }
                getId('challenge3').style.display = strangeness[6][3] >= 1 ? '' : 'none';
            }
        }
    } else if (tab === 'upgrade' || tab === 'Elements') {
        if (subtab === 'Upgrades') {
            if (!global.debug.visited.upgrades) {
                global.debug.visited.upgrades = true;
                const upgradesInfo = global.upgradesInfo[active];
                const researchesInfo = global.researchesInfo[active];
                const researchesExtraInfo = global.researchesExtraInfo[active];
                const researchHTML = specialHTML.researchHTML[active];
                const researchExtraHTML = specialHTML.researchExtraHTML[active];
                const researchExtraDivHTML = specialHTML.researchExtraDivHTML[active];
                for (let i = upgradesInfo.maxActive; i < specialHTML.lastUpgrade; i++) { getId(`upgrade${i + 1}`).style.display = 'none'; }
                for (let i = researchesInfo.maxActive; i < specialHTML.lastResearch; i++) { getId(`research${i + 1}`).style.display = 'none'; }
                for (let i = researchesExtraInfo.maxActive; i < specialHTML.lastResearchExtra; i++) { getId(`researchExtra${i + 1}`).style.display = 'none'; }

                const showU: number[] = []; //Upgrades
                const showR: number[] = []; //Researches
                const showE: number[] = []; //ResearchesExtra
                if (active === 1) {
                    showU.push(2, 3, 4, 5);
                    showR.push(0, 1, 2, 3, 4, 5);
                    if (vacuum) {
                        showU.push(0, 1);
                        showE.push(0, 2);
                    } else {
                        getId('upgrade1').style.display = 'none';
                        getId('upgrade2').style.display = 'none';
                        getId('extraResearches').style.display = 'none';
                    }
                } else if (active === 2) {
                    showU.push(0);
                    showR.push(0, 1);
                    showE.push(0, 1);
                } else if (active === 3) {
                    showU.push(0, 1);
                    showR.push(0, 1);
                    showE.push(0);
                } else if (active === 4) {
                    showU.push(0, 1, 2);
                    showR.push(0, 1, 2);
                    showE.push(0);
                    getId('extraResearches').style.display = '';
                } else if (active === 5) {
                    showE.push(0);
                    if (vacuum) {
                        showU.push(0, 1);
                        showR.push(0, 1);
                        getId('extraResearches').style.display = '';
                    }
                } else if (active === 6) {
                    showU.push(0);
                    showR.push(0);
                    showE.push(0, 1, 2, 3, 4);
                }
                getId('upgrades').style.display = '';
                getId('stageResearches').style.display = '';
                getQuery('#research1 > span').style.minWidth = '';
                getQuery('#research2 > span').style.minWidth = '';
                getQuery('#researchExtra1 > span').style.minWidth = '';

                specialHTML.lastUpgrade = upgradesInfo.maxActive;
                for (let i = 0; i < specialHTML.lastUpgrade; i++) {
                    const image = getId(`upgrade${i + 1}`) as HTMLInputElement;
                    if (showU.includes(i)) { image.style.display = ''; }
                    cacheImage(image, `Used_art/${specialHTML.upgradeHTML[active][i]}`);
                    image.alt = upgradesInfo.name[i];
                }

                specialHTML.lastResearch = researchesInfo.maxActive;
                for (let i = 0; i < specialHTML.lastResearch; i++) {
                    const main = getId(`research${i + 1}`);
                    if (showR.includes(i)) { main.style.display = ''; }
                    main.className = researchHTML[i][1];
                    const image = getQuery(`#research${i + 1} > input`) as HTMLInputElement;
                    cacheImage(image, `Used_art/${researchHTML[i][0]}`);
                    image.alt = researchesInfo.name[i];
                }

                specialHTML.lastResearchExtra = researchesExtraInfo.maxActive;
                for (let i = 0; i < specialHTML.lastResearchExtra; i++) {
                    const main = getId(`researchExtra${i + 1}`);
                    if (showE.includes(i)) { main.style.display = ''; }
                    main.className = researchExtraHTML[i][1];
                    const image = getQuery(`#researchExtra${i + 1} > input`) as HTMLInputElement;
                    cacheImage(image, `Used_art/${researchExtraHTML[i][0]}`);
                    image.alt = researchesExtraInfo.name[i];
                }
                getQuery('#extraResearches > div').className = `researchesDiv ${researchExtraDivHTML[1]}`;
                const extraImgId = getQuery('#extraResearches > img') as HTMLImageElement;
                cacheImage(extraImgId, `Used_art/${researchExtraDivHTML[0]}`);
                extraImgId.dataset.title = `${researchExtraDivHTML[2]} Researches (Special)`;

                if (highest < 17) { getId('researches').style.display = ''; }
                if (globalSave.SRSettings[0]) { getId('extraResearches').ariaLabel = `${researchExtraDivHTML[2]} Researches (Special)`; }
            }
            if (vacuum) {
                getId('researchAuto1').style.display = forceShow || player.researchesExtra[1][2] >= 2 ? '' : 'none';
                getId('researchAuto2').style.display = forceShow || player.accretion.rank >= 6 ? '' : 'none';
            }
            if (active === 1) {
                const superposition = forceShow || upgrades[1][5] === 1;

                getId('upgrade7').style.display = superposition ? '' : 'none';
                getId('upgrade8').style.display = superposition ? '' : 'none';
                getId('upgrade9').style.display = superposition ? '' : 'none';
                getId('upgrade10').style.display = superposition ? '' : 'none';
                getId('stageResearches').style.display = superposition ? '' : 'none';
                if (vacuum) {
                    getId('upgrade11').style.display = superposition && strangeness[5][10] >= 1 ? '' : 'none';
                    getId('extraResearches').style.display = superposition ? '' : 'none';
                    getId('researchExtra2').style.display = forceShow || player.researchesExtra[1][2] >= 2 ? '' : 'none';
                    getId('researchExtra4').style.display = forceShow || player.researchesExtra[1][2] >= 1 ? '' : 'none';
                    getId('researchExtra5').style.display = forceShow || player.accretion.rank >= 6 ? '' : 'none';
                    getId('researchExtra6').style.display = strangeness[5][10] >= 1 && (forceShow || player.accretion.rank >= 6) ? '' : 'none';
                }
                if (highest < 17) { getId('researches').style.display = superposition ? '' : 'none'; }
            } else if (active === 2) {
                const puddle2 = forceShow || player.buildings[2][2].created;
                const puddle3 = forceShow || player.buildings[2][3].created;
                const puddle4 = forceShow || player.buildings[2][4].created;
                const puddle5 = forceShow || player.buildings[2][5].created;

                getId('upgrade2').style.display = puddle2 ? '' : 'none';
                getId('upgrade3').style.display = puddle3 ? '' : 'none';
                getId('upgrade4').style.display = puddle2 ? '' : 'none';
                getId('upgrade5').style.display = puddle2 ? '' : 'none';
                getId('upgrade6').style.display = puddle3 ? '' : 'none';
                getId('upgrade7').style.display = puddle4 ? '' : 'none';
                getId('upgrade8').style.display = strangeness[2][2] >= 3 && puddle5 ? '' : 'none';
                if (vacuum) {
                    getId('upgrade9').style.display = strangeness[2][8] >= 3 && (forceShow || player.buildings[2][6].created) ? '' : 'none';
                    getId('research7').style.display = strangeness[5][10] >= 2 && player.tree[1][5] >= 3 && puddle5 ? '' : 'none';
                    getId('researchExtra4').style.display = forceShow || player.accretion.rank >= 6 ? '' : 'none';
                    getId('researchExtra5').style.display = strangeness[5][10] >= 2 && (player.accretion.rank >= 7 || (forceShow && strangeness[3][9] >= 1)) ? '' : 'none';
                }
                getId('research2').style.display = puddle2 ? '' : 'none';
                getId('research3').style.display = puddle2 ? '' : 'none';
                getId('research4').style.display = puddle2 ? '' : 'none';
                getId('research5').style.display = puddle3 ? '' : 'none';
                getId('research6').style.display = puddle4 ? '' : 'none';
                getId('extraResearches').style.display = forceShow || upgrades[2][2] === 1 ? '' : 'none';
                getId('researchExtra3').style.display = puddle5 ? '' : 'none';
            } else if (active === 3) {
                const rank = player.accretion.rank;
                const planetesimal = forceShow || player.buildings[3][2].created;

                getId('upgrade3').style.display = forceShow || rank >= 2 ? '' : 'none';
                getId('upgrade4').style.display = planetesimal ? '' : 'none';
                getId('upgrade5').style.display = forceShow || rank >= 3 ? '' : 'none';
                getId('upgrade6').style.display = forceShow || rank >= 4 || upgrades[3][4] === 1 ? '' : 'none';
                getId('upgrade7').style.display = forceShow || rank >= 4 ? '' : 'none';
                getId('upgrade8').style.display = strangeness[3][2] >= 3 && (forceShow || rank >= 4) ? '' : 'none';
                getId('upgrade9').style.display = forceShow || rank >= 4 ? '' : 'none';
                getId('upgrade10').style.display = forceShow || rank >= 4 ? '' : 'none';
                getId('upgrade11').style.display = forceShow || rank >= 5 ? '' : 'none';
                getId('upgrade12').style.display = forceShow || rank >= 5 ? '' : 'none';
                getId('upgrade13').style.display = forceShow || rank >= 5 ? '' : 'none';
                getId('research3').style.display = planetesimal ? '' : 'none';
                getId('research4').style.display = planetesimal ? '' : 'none';
                getId('research5').style.display = forceShow || rank >= 3 ? '' : 'none';
                getId('research6').style.display = forceShow || rank >= 3 ? '' : 'none';
                getId('research7').style.display = forceShow || rank >= 4 || upgrades[3][4] === 1 ? '' : 'none';
                getId('research8').style.display = forceShow || rank >= 4 ? '' : 'none';
                getId('research9').style.display = forceShow || rank >= 5 ? '' : 'none';
                getId('extraResearches').style.display = forceShow || rank >= 2 ? '' : 'none';
                getId('researchExtra2').style.display = forceShow || rank >= 3 ? '' : 'none';
                getId('researchExtra3').style.display = forceShow || rank >= 4 ? '' : 'none';
                getId('researchExtra4').style.display = forceShow || rank >= 5 ? '' : 'none';
                if (vacuum) {
                    getId('upgrade14').style.display = strangeness[5][10] >= 3 && (rank >= 7 || (forceShow && strangeness[3][9] >= 1)) ? '' : 'none';
                    getId('researchExtra5').style.display = forceShow || (rank >= 3 && player.researchesExtra[1][2] >= 2) ? '' : 'none';
                    getId('researchExtra6').style.display = strangeness[5][10] >= 3 && (forceShow || rank >= 6) ? '' : 'none';
                } else {
                    getId('upgrades').style.display = forceShow || rank >= 1 ? '' : 'none';
                    getId('stageResearches').style.display = forceShow || rank >= 1 ? '' : 'none';
                }
            } else if (active === 4) {
                const stars = player.collapse.stars;
                const ignoreStars = forceShow || player.researchesExtra[5][0] >= 1;

                getId('upgrade4').style.display = strangeness[4][2] >= 3 ? '' : 'none';
                getId('upgrade5').style.display = strangeness[4][9] >= 1 ? '' : 'none';
                getId('research4').style.display = strangeness[4][2] >= 1 && (ignoreStars || stars[0] > 0) ? '' : 'none';
                getId('research5').style.display = ignoreStars || stars[2] > 0 ? '' : 'none';
                getId('researchExtra2').style.display = ignoreStars || stars[0] > 0 ? '' : 'none';
                getId('researchExtra3').style.display = strangeness[4][2] >= 2 && (ignoreStars || stars[0] > 0) ? '' : 'none';
                if (vacuum) {
                    getId('upgrade6').style.display = strangeness[5][10] >= 4 && player.tree[1][7] >= 3 ? '' : 'none';
                    getId('research6').style.display = strangeness[4][9] >= 3 && (ignoreStars || stars[2] > 0) ? '' : 'none';
                    getId('researchExtra4').style.display = strangeness[4][9] >= 2 && (ignoreStars || stars[1] > 0) ? '' : 'none';
                    getId('researchExtra5').style.display = strangeness[5][10] >= 4 && player.tree[1][7] >= 3 && (ignoreStars || stars[2] > 0) ? '' : 'none';
                }
            } else if (active === 5) {
                const galaxy = player.researchesExtra[5][0] >= 1 || (forceShow && (vacuum || player.milestones[4][1] >= 8) && strangeness[5][3] >= 1);
                const unlocked = (vacuum ? player.accretion.rank >= 7 || (forceShow && strangeness[3][9] >= 1) : player.tree[1][9] >= 1) && highest >= 19;
                const stable = unlocked && (vacuum || (player.challenges.active === 1 ? player.toggles.stability : player.tree[0][4] >= 1));
                const { unlockU, unlockR, unlockE } = global.mergeInfo;
                const universes = player.verses[0].true[vacuum ? 0 : 1];
                getId('upgrade3').style.display = galaxy ? '' : 'none';
                getId('upgrade4').style.display = galaxy && (vacuum ? player.accretion.rank >= 7 || (forceShow && strangeness[3][9] >= 1) : player.milestones[5][1] >= 8) ? '' : 'none';
                for (let i = 4; i <= 7; i++) { getId(`upgrade${i + 1}`).style.display = unlocked && universes >= unlockU[i] ? '' : 'none'; }
                for (let i = 2; i <= 4; i++) { getId(`research${i + 1}`).style.display = unlocked && universes >= unlockR[i] ? '' : 'none'; }
                for (let i = 1; i <= 5; i++) { getId(`researchExtra${i + 1}`).style.display = stable && universes >= unlockE[i] ? '' : 'none'; }
                if (!vacuum) {
                    const nebula = player.milestones[2][0] >= 7;
                    const cluster = player.milestones[3][0] >= 7;

                    getId('upgrades').style.display = nebula || cluster ? '' : 'none';
                    getId('upgrade1').style.display = nebula ? '' : 'none';
                    getId('upgrade2').style.display = cluster ? '' : 'none';
                    getId('stageResearches').style.display = nebula || cluster ? '' : 'none';
                    getId('research1').style.display = nebula ? '' : 'none';
                    getId('research2').style.display = cluster ? '' : 'none';
                    getId('extraResearches').style.display = player.milestones[4][1] >= 8 ? '' : 'none';
                }
            } else if (active === 6) {
                const darkEnergy = upgrades[6][0] === 1 || (forceShow && highest >= 23 && strangeness[6][3] >= 1);
                getId('upgrades').style.display = darkEnergy || player.researches[6][0] >= 20 ? '' : 'none';
                getId('stageResearches').style.display = strangeness[6][3] >= 1 ? '' : 'none';
                getId('extraResearches').style.display = darkEnergy ? '' : 'none';
                if (strangeness[6][3] >= 1) {
                    getId('research2').style.display = darkEnergy || player.researches[6][0] >= 10 ? '' : 'none';
                    getId('research3').style.display = darkEnergy || player.researches[6][0] >= 12 ? '' : 'none';
                    getId('research4').style.display = darkEnergy ? '' : 'none';
                    if (vacuum) {
                        getId('upgrade2').style.display = darkEnergy ? '' : 'none';
                    }
                }
            }
        } else if (subtab === 'Elements') {
            if (!global.debug.visited.elements) {
                global.debug.visited.elements = true;
                const folder = `Used_art/${global.april.antimatter ? 'April/' : ''}`;
                for (let i = 0; i < global.elementsInfo.name.length; i++) {
                    (getId(`element${i}`) as HTMLInputElement).src = `${folder}Element${i}.png`;
                }
            }
            const neutron = forceShow || (upgrades[4][2] === 1 && (player.collapse.stars[1] > 0 || player.researchesExtra[5][0] >= 1));
            const verses = forceShow || upgrades[4][4] === 1 ? 1 + player.verses[0].true[vacuum ? 0 : 1] : 0;
            //if (upgrades[4][5] === 1) { verses += 1 + player.verses[1].true; }

            let columns = 18 - (forceShow || upgrades[4][3] === 1 ? 0 : 2) - (verses > 1 ? 0 : verses === 1 ? 1 : 2);
            getId('elementsGrid').style.display = forceShow || upgrades[4][2] === 1 ? '' : 'flex';
            for (let i = 6; i <= 10; i++) { getId(`element${i}`).style.display = forceShow || upgrades[4][2] === 1 ? '' : 'none'; }
            for (let i = 11; i <= 26; i++) { getId(`element${i}`).style.display = neutron ? '' : 'none'; }
            if (!neutron) {
                columns = 8;
            } else if (player.progress.element < 23) { //26 - showAhead
                for (let i = 26; i > Math.max(player.progress.element + 3, 10); i--) { getId(`element${i}`).style.display = 'none'; }
                columns = Math.max(player.progress.element - 9, 8); //min + show + showAhead - 20
            }
            getId('element27').style.display = forceShow || upgrades[4][3] === 1 ? '' : 'none';
            getId('element28').style.display = forceShow || upgrades[4][3] === 1 ? '' : 'none';
            for (let i = 29; i < global.elementsInfo.name.length; i++) {
                getId(`element${i}`).style.display = verses >= i - 28 ? '' : 'none';
            }
            document.documentElement.style.setProperty('--elements-columns', `${columns}`);
        }
    } else if (tab === 'strangeness') {
        if (subtab === 'Matter') {
            if (!global.debug.visited.strangeness) {
                global.debug.visited.strangeness = true;
                for (let s = 1; s < global.strangenessInfo.length; s++) {
                    for (let i = 0; i < global.strangenessInfo[s].name.length; i++) {
                        const image = getQuery(`#strange${i + 1}Stage${s} > input`) as HTMLInputElement;
                        image.src = `Used_art/${image.dataset.src}`;
                        delete image.dataset.src;
                    }
                }
            }
            const universes = player.verses[0].current;
            const showX = global.sessionToggles[1];
            const show1 = universes < 2 || showX;
            const show2 = universes < 3 || showX;
            const show3 = universes < 5 || showX;
            const strangeletsUnlocked = vacuum ? strangeness[5][8] >= 1 : strangeness[6][3] >= 1;
            getId('strange1').style.display = strangeletsUnlocked || player.strange[1].vacuum > 0 ? '' : 'none';
            if (getId('strange0EffectsMain').style.display !== 'none') {
                getId('strange0Effect1Level2').style.display = strangeness[1][6] >= 2 ? '' : 'none';
                getId('strange0Effect2Level2').style.display = strangeness[2][6] >= 2 ? '' : 'none';
                getId('strange0Effect3Level2').style.display = strangeness[3][7] >= 2 ? '' : 'none';
                getId('strange0Effect4Level2').style.display = strangeness[4][7] >= 2 ? '' : 'none';
                getId('strange0Effect5Level2').style.display = strangeness[5][7] >= 2 ? '' : 'none';
            }
            if (vacuum) {
                const bound = strangeness[5][3] >= 1;
                const voidProgress = player.challenges.void;

                getId('strange1Unlocked').style.display = strangeletsUnlocked ? '' : 'none';
                getId('strange5Stage1').style.display = voidProgress[4] >= 1 || show3 ? '' : 'none';
                getId('strange8Stage1').style.display = voidProgress[1] >= 1 ? '' : 'none';
                getId('strange9Stage1').style.display = (universes >= 1 ? showX : voidProgress[1] >= 2) ? '' : 'none';
                getId('strange10Stage1').style.display = voidProgress[4] >= 2 ? '' : 'none';
                getId('strange5Stage2').style.display = voidProgress[4] >= 1 || show3 ? '' : 'none';
                getId('strange8Stage2').style.display = voidProgress[1] >= 3 ? '' : 'none';
                getId('strange9Stage2').style.display = voidProgress[2] >= 1 ? '' : 'none';
                getId('strange10Stage2').style.display = voidProgress[2] >= 2 ? '' : 'none';
                getId('strange5Stage3').style.display = voidProgress[4] >= 1 || show3 ? '' : 'none';
                getId('strange9Stage3').style.display = voidProgress[4] >= 4 ? '' : 'none';
                getId('strange10Stage3').style.display = voidProgress[5] >= 1 ? '' : 'none';
                getId('strange5Stage4').style.display = voidProgress[4] >= 1 || show3 ? '' : 'none';
                getId('strange9Stage4').style.display = voidProgress[4] >= 3 ? '' : 'none';
                getId('strange10Stage4').style.display = voidProgress[4] >= 5 ? '' : 'none';
                getId('strange1Stage5').style.display = bound ? '' : 'none';
                getId('strange2Stage5').style.display = bound ? '' : 'none';
                getId('strange5Stage5').style.display = (voidProgress[5] >= 2 || (universes >= 5 ? show3 : voidProgress[4] >= 1)) && bound ? '' : 'none';
                getId('strange6Stage5').style.display = show1 && bound ? '' : 'none';
                getId('strange8Stage5').style.display = bound ? '' : 'none';
                getId('strange9Stage5').style.display = voidProgress[3] >= 5 ? '' : 'none';
                getId('strange10Stage5').style.display = (voidProgress[5] >= 2 || (universes >= 5 ? show3 : voidProgress[3] >= 6)) && bound ? '' : 'none';
                getId('strange11Stage5').style.display = voidProgress[2] >= 3 && bound ? '' : 'none';
                if (global.debug.MDStrangePage === null) {
                    getId('strangenessSection6').style.display = voidProgress[5] >= 2 ? '' : 'none';
                }
                if (globalSave.MDSettings[0]) {
                    getId('strangenessPage6').style.display = voidProgress[5] >= 2 ? '' : 'none';
                    if (global.debug.MDStrangePage === 6 && voidProgress[5] < 2) { MDStrangenessPage(1); }
                }
            } else {
                const milestones = player.milestones;
                const strange5 = milestones[4][0] >= 8;
                const firstTwo = milestones[2][0] >= 7 || milestones[3][0] >= 7;

                getId('strange0Type').textContent = global.strangeInfo.name[(strangeletsUnlocked || player.tree[1][9] >= 1) && active === 6 ? 1 : 0];
                getId('strangeRateType').textContent = global.strangeInfo.name[(strangeletsUnlocked || player.tree[1][9] >= 1) && active === 6 ? 1 : 0];
                getId('strange5Stage1').style.display = show3 ? '' : 'none';
                getId('strange7Stage1').style.display = strange5 ? '' : 'none';
                getId('strange5Stage2').style.display = show3 ? '' : 'none';
                getId('strange7Stage2').style.display = strange5 ? '' : 'none';
                getId('strange5Stage3').style.display = show3 ? '' : 'none';
                getId('strange8Stage3').style.display = strange5 ? '' : 'none';
                getId('strange10Stage3').style.display = milestones[2][2] >= 1 ? '' : 'none';
                getId('strange5Stage4').style.display = show3 ? '' : 'none';
                getId('strange8Stage4').style.display = strange5 ? '' : 'none';
                getId('strange10Stage4').style.display = strange5 && player.tree[1][9] >= 1 ? '' : 'none';
                getId('strange1Stage5').style.display = firstTwo ? '' : 'none';
                getId('strange2Stage5').style.display = firstTwo ? '' : 'none';
                getId('strange3Stage5').style.display = milestones[5][0] >= 8 ? '' : 'none';
                getId('strange4Stage5').style.display = firstTwo ? '' : 'none';
                getId('strange5Stage5').style.display = show3 && milestones[4][1] >= 8 ? '' : 'none';
                getId('strange6Stage5').style.display = show1 && firstTwo ? '' : 'none';
                getId('strange10Stage5').style.display = (universes < 21 || showX) && player.tree[1][9] >= 1 ? '' : 'none';
                getId('strange1Stage6').style.display = strangeletsUnlocked ? '' : 'none';
                getId('strange2Stage6').style.display = strangeletsUnlocked ? '' : 'none';
                getId('strange3Stage6').style.display = strangeletsUnlocked ? '' : 'none';
                getId('strange5Stage6').style.display = strangeletsUnlocked ? '' : 'none';
                if (global.debug.MDStrangePage === null) {
                    getId('strangenessSection5').style.display = strange5 ? '' : 'none';
                    getId('strangenessSection6').style.display = player.tree[1][9] >= 1 ? '' : 'none';
                }
                if (globalSave.MDSettings[0]) {
                    getId('strangenessPage5').style.display = strange5 ? '' : 'none';
                    getId('strangenessPage6').style.display = player.tree[1][9] >= 1 ? '' : 'none';
                    if (global.debug.MDStrangePage === 5 ? !strange5 : (global.debug.MDStrangePage === 6 && player.tree[1][9] < 1)) { MDStrangenessPage(1); }
                }
                if (highest < 15) { getId('strange0').style.cursor = milestones[4][0] < 8 ? 'unset' : ''; }
            }
            getId('strange6Stage1').style.display = show1 ? '' : 'none';
            getId('strange6Stage2').style.display = show1 ? '' : 'none';
            getId('strange6Stage3').style.display = show1 ? '' : 'none';
            getId('strange7Stage3').style.display = show2 ? '' : 'none';
            getId('strange6Stage4').style.display = show1 ? '' : 'none';
            getId('strange7Stage4').style.display = show2 ? '' : 'none';
            getId('strange7Stage5').style.display = universes < 8 || showX ? '' : 'none';
        } else if (subtab === 'Milestones') {
            if (vacuum) {
                getId('milestonesProgressArea').style.display = player.challenges.active === 0 && player.tree[0][4] >= 1 ? '' : 'none';
            } else {
                const moreUnlocked = strangeness[6][4] >= 1;
                const milestonesS4 = player.milestones[4];
                for (let s = 1; s < 6; s++) {
                    getId(`milestone3Stage${s}Div`).style.display = moreUnlocked ? '' : 'none';
                    getId(`milestone3Stage${s}Main`).style.display = moreUnlocked ? '' : 'none';
                }
                getId('milestone1Stage5Div').style.display = milestonesS4[0] >= 8 ? '' : 'none';
                getId('milestone2Stage5Div').style.display = milestonesS4[1] >= 8 ? '' : 'none';
                if (global.stageInfo.activeAll.includes(4)) { getId('milestonesStage5Main').style.display = milestonesS4[0] >= 8 ? '' : 'none'; }
                if (global.stageInfo.activeAll.includes(5)) {
                    getId('milestone2Stage5Main').style.display = milestonesS4[1] >= 8 ? '' : 'none';
                } else { getId('milestone3Stage5Main').style.display = 'none'; }
            }
        }
    } else if (tab === 'inflation') {
        if (subtab === 'Matter') {
            if (!global.debug.visited.inflation) {
                global.debug.visited.inflation = true;
                for (let s = 0; s < global.treeInfo.length; s++) {
                    for (let i = 0; i < global.treeInfo[s].name.length; i++) {
                        const image = getQuery(`#inflation${i + 1}Tree${s + 1} > input`) as HTMLInputElement;
                        image.src = `Used_art/${image.dataset.src}`;
                        delete image.dataset.src;
                    }
                }
            }
            const supervoid = player.challenges.supervoid;
            getId('inflation6Tree1').style.display = supervoid[3] >= 4 ? '' : 'none';
            getId('inflation7Tree1').style.display = supervoid[4] >= 3 ? '' : 'none';
            getId('inflation8Tree1').style.display = supervoid[2] >= 2 ? '' : 'none';
            getId('inflation3Tree2').style.display = supervoid[4] >= 2 ? '' : 'none';
            getId('inflation4Tree2').style.display = supervoid[3] >= 3 ? '' : 'none';
            getId('inflation5Tree2').style.display = supervoid[1] >= 1 ? '' : 'none';
            getId('inflation6Tree2').style.display = supervoid[2] >= 1 ? '' : 'none';
            getId('inflation7Tree2').style.display = supervoid[3] >= 1 ? '' : 'none';
            getId('inflation8Tree2').style.display = supervoid[4] >= 1 ? '' : 'none';
            getId('inflation9Tree2').style.display = supervoid[1] >= 3 ? '' : 'none';
        } else if (subtab === 'Milestones') {
            getId('voidSwitchFall').textContent = global.april.ultravoid !== null ? 'Ultravoid' : player.toggles.supervoid ? 'Supervoid' : 'Void';
            const supervoid = player.challenges.supervoid;
            getId('inflationSupervoid1').style.display = supervoid[1] >= 2 ? '' : 'none';
            getId('inflationSupervoid2').style.display = supervoid[3] >= 2 ? '' : 'none';
            getId('inflationSupervoid3').style.display = supervoid[3] >= 5 ? '' : 'none';
            getId('inflationSupervoid4').style.display = supervoid[4] >= 4 ? '' : 'none';
            getQuery('#inflationSupervoid4 > span').textContent = format(0.1);
            getQuery('#inflationMilestone1 > span > span').textContent = format(1.5);
            getQuery('#endMilestone2 > span > span').textContent = format(0.2);
            getQuery('#endMilestone3 > span > span').textContent = format(0.1);
            const ends = player.inflation.ends;
            for (let i = 0; i < 3; i++) {
                getId(`endMilestone${i + 1}`).classList[ends[i] >= 1 ? 'add' : 'remove']('completed');
            }
            const current = player.verses[0].current;
            for (let i = 1, f1 = 1, f2 = 1, old = f1; i <= 9; i++, f1 = f2, f2 += old, old = f1) {
                getId(`inflationMilestone${i}`).classList[current >= f2 ? 'add' : 'remove']('completed');
            }
        }
    } else if (tab === 'settings') {
        if (subtab === 'Settings') {
            const { researchesAuto } = player;

            getId('warpButton').style.display = player.challenges.supervoid[3] >= 4 || globalSave.developerMode ? '' : 'none';
            const showAuto1 = strangeness[1][4] >= 1 || (researchesAuto[2] >= 1 && (vacuum || player.stage.current === 1));
            const showAuto2 = strangeness[2][4] >= 1 || (vacuum ? researchesAuto[2] >= 3 : (researchesAuto[2] >= 1 && player.stage.current === 2));
            const showAuto3 = strangeness[3][4] >= 1 || (vacuum ? researchesAuto[2] >= 2 : (researchesAuto[2] >= 1 && player.stage.current === 3));
            const showAuto4 = strangeness[4][4] >= 1 || (vacuum ? researchesAuto[2] >= 4 : (researchesAuto[2] >= 1 && player.stage.current >= 4));
            getId('toggleAuto10').style.display = player.verses[0].lowest[0] <= 3 ? '' : 'none';
            getId('toggleAuto10Info').style.display = player.verses[0].lowest[0] <= 3 ? '' : 'none';
            getId('autoSMain').style.display = player.progress.universe >= 13 ? '' : 'none';
            getId('autoDMain').style.display = player.verses[0].lowest[0] <= 6 ? '' : 'none';
            const disabledIDs = [getId('toggleAuto0'), getId('toggleAuto1'), getId('toggleAuto2'), getId('toggleAuto3'), getId('toggleAuto4'), getId('toggleAuto9'), getId('toggleAuto10'),
                getId('toggleAuto11'), getId('toggleAuto8'), getId('toggleAuto5'), getId('toggleAuto6'), getId('toggleAuto7'), getId('toggleAuto12')];
            const conditions = [strangeness[5][6] >= 1, showAuto1, showAuto2, showAuto3, showAuto4, strangeness[5][9] >= 1, strangeness[6][3] >= 1, //&& player.verses[0].lowest[0] <= 3
                player.verses[0].current >= 13, researchesAuto[1] >= 2, researchesAuto[0] >= 1, researchesAuto[0] >= 2, researchesAuto[0] >= 3, strangeness[6][3] >= 1]; //&& player.verses[0].lowest[0] <= 6
            if (getId('toggleAuto0Menu').style.display !== 'none') {
                const activeElement = document.activeElement;
                const input1 = getId('stageInput') as HTMLInputElement;
                const input2 = getId('stageInputType') as HTMLInputElement;
                const type = stageResetType(activeElement !== input2 ? player.stage.input[0] : Math.min(Number(input2.value), player.stage.input.length - 1));
                if (activeElement !== input1) { input1.value = format(player.stage.input[type], { type: 'input' }); }
                getId('stageAutoType').textContent = ['Strange quarks', 'seconds this Stage', 'seconds since peak'][type - 1];
                getQuery('#stageAutoInterstellar2 > span').textContent = `${type}`;
                getQuery('#stageAutoInterstellar2 > span:last-of-type').textContent = `${stageResetType(3)}`;
                getId('stageAutoAbyss').style.display = player.verses[0].lowest[0] <= 1 ? '' : 'none';
                if (!vacuum) {
                    disabledIDs.push(input1, input2, getId('toggleNormal4')); //getId('toggleNormal6')
                    conditions.push(strangeness[5][6] >= 2, strangeness[5][6] >= 2, player.tree[0][4] >= 1 && player.tree[1][9] >= 1); //player.verses[0].lowest[0] <= 1
                }
            }
            if (!vacuum && getId('toggleAuto9Menu').style.display !== 'none') {
                disabledIDs.push(getId('mergeInput'), getId('mergeInputSince'));
                conditions.push(player.tree[0][4] >= 1 && player.tree[1][9] >= 1, player.tree[0][4] >= 1 && player.tree[1][9] >= 1);
            }
            for (let i = 0; i < disabledIDs.length; i++) { disabledIDs[i].classList[conditions[i] ? 'remove' : 'add']('notUnlocked'); }
            if (globalSave.SRSettings[0]) { //No idea what is proper state to use here
                for (let i = 0; i < disabledIDs.length; i++) { disabledIDs[i].ariaReadOnly = `${conditions[i]}`; }
            }
            if (highest < 23) {
                if (highest < 15) {
                    getId('stageAutoInterstellar1').style.display = strangeness[5][6] >= 2 ? '' : 'none';
                    getId('stageAutoInterstellar2').style.display = strangeness[5][6] >= 2 ? '' : 'none';
                }
                if (highest < 17) {
                    getId('resetToggles').style.display = (!vacuum && highest >= 2) || upgrades[1][5] === 1 ? '' : 'none';
                    getId('dischargeToggleReset').style.display = (!vacuum && highest >= 11) || upgrades[1][5] === 1 ? '' : 'none';
                    getId('vaporizationToggleReset').style.display = (!vacuum && highest >= 11) || upgrades[2][2] === 1 ? '' : 'none';
                    getId('rankToggleReset').style.display = (!vacuum && highest >= 11) || global.stageInfo.activeAll.includes(3) ? '' : 'none';
                    getId('collapseToggleReset').style.display = (!vacuum && highest >= 11) || upgrades[4][0] === 1 ? '' : 'none';
                    getId('autoTogglesUpgrades').style.display = researchesAuto[0] >= 1 || researchesAuto[1] >= 2 ? '' : 'none';
                    getId('autoElMain').style.display = researchesAuto[1] >= 2 ? '' : 'none';
                    getId('autoUMain').style.display = researchesAuto[0] >= 1 ? '' : 'none';
                    getId('autoRMain').style.display = researchesAuto[0] >= 2 ? '' : 'none';
                    getId('autoEMain').style.display = researchesAuto[0] >= 3 ? '' : 'none';
                }
                if (highest < 18) {
                    getId('vaporizationExtra').style.display = player.challenges.void[4] >= 1 ? '' : 'none';
                    getId('mergeToggleReset').style.display = upgrades[5][3] === 1 ? '' : 'none';
                    getId('saveFileNameGalaxy').style.display = (vacuum ? strangeness[5][3] >= 1 : player.milestones[4][1] >= 8) ? '' : 'none';
                }
                if (highest < 19) {
                    getId('toggleAuto0').style.display = strangeness[5][6] >= 1 ? '' : 'none';
                    getId('toggleAuto0Info').style.display = strangeness[5][6] >= 1 ? '' : 'none';
                    getId('stageAutoMerge').style.display = strangeness[3][9] >= 1 ? '' : 'none';
                    getId('toggleAuto1').style.display = showAuto1 ? '' : 'none';
                    getId('toggleAuto2').style.display = showAuto2 ? '' : 'none';
                    getId('toggleAuto2Info').style.display = showAuto2 ? '' : 'none';
                    getId('toggleAuto3').style.display = showAuto3 ? '' : 'none';
                    getId('toggleAuto4').style.display = showAuto4 ? '' : 'none';
                    getId('toggleAuto4Info').style.display = showAuto4 ? '' : 'none';
                    getId('toggleAuto9').style.display = strangeness[5][9] >= 1 ? '' : 'none';
                    getId('toggleAuto9Info').style.display = strangeness[5][9] >= 1 ? '' : 'none';
                }
                getId('nucleationToggleReset').style.display = strangeness[6][3] >= 1 && upgrades[6][0] === 1 ? '' : 'none';
            }
        } else if (subtab === 'History') {
            if (global.debug.historyStage !== player.stage.resets) {
                const list = global.historyStorage.stage;

                let text = '';
                for (let i = 0; i < Math.min(list.length, player.history.stage.input[1]); i++) {
                    text += `<li>${format(list[i][1], { padding: true })} Strange quarks, <span class="darkorchidText">${format(list[i][1] / list[i][0], { type: 'income' })}</span> | Peak: <span class="darkorchidText">${format(list[i][3], { type: 'income' })}</span>\n${list[i][2] > 0 ? `${format(list[i][2], { padding: true })} Strangelets, <span class="darkorchidText">${format(list[i][2] / list[i][0], { type: 'income' })}</span>, ` : ''}<span class="blueText">${format(list[i][0], { type: 'time' })}</span> | At: <span class="blueText">${format(list[i][4], { type: 'time' })}</span></li>`;
                }
                getId('stageHistoryList').innerHTML = text !== '' ? text : '<li class="redText">Reference list is empty</li>';

                const best = player.history.stage.best;
                getId('stageHistoryBest').innerHTML = `${format(best[1], { padding: true })} Strange quarks, <span class="darkorchidText">${format(best[1] / best[0], { type: 'income' })}</span> | Peak: <span class="darkorchidText">${format(best[3], { type: 'income' })}</span>\n${best[2] > 0 ? `${format(best[2], { padding: true })} Strangelets, <span class="darkorchidText">${format(best[2] / best[0], { type: 'income' })}</span>, ` : ''}<span class="blueText">${format(best[0], { type: 'time' })}</span> | At: <span class="blueText">${format(best[4], { type: 'time' })}</span>`;
                global.debug.historyStage = player.stage.resets;
            }

            const total = player.inflation.ends[0] + player.inflation.ends[1] + player.inflation.ends[2];
            if (global.debug.historyEnd !== total) {
                const list = global.historyStorage.end;

                let text = '';
                for (let i = 0; i < Math.min(list.length, player.history.end.input[1]); i++) {
                    text += `<li><span class="darkvioletText">${format(list[i][1], { padding: true })} Cosmons</span>, <span class="darkorchidText">${format(list[i][1] / list[i][0], { type: 'income' })}</span> | Peak: <span class="darkorchidText">${format(list[i][3], { type: 'income' })}</span>\n<span class="darkvioletText">Type:</span> <span class="brownText">Big ${list[i][2] === 2 ? 'Freeze' : list[i][2] === 1 ? 'Rip' : 'Crunch'}</span>, <span class="blueText">${format(list[i][0], { type: 'time' })}</span> | At: <span class="blueText">${format(list[i][4], { type: 'time' })}</span></li>`;
                }
                getId('endHistoryList').innerHTML = text !== '' ? text : '<li class="redText">Reference list is empty</li>';

                const best = player.history.end.best;
                getId('endHistoryBest').innerHTML = `<span class="darkvioletText">${format(best[1], { padding: true })} Cosmons</span>, <span class="darkorchidText">${format(best[1] / best[0], { type: 'income' })}</span> | Peak: <span class="darkorchidText">${format(best[3], { type: 'income' })}</span>\n<span class="darkvioletText">Type:</span> <span class="brownText">Big ${best[2] === 2 ? 'Freeze' : best[2] === 1 ? 'Rip' : 'Crunch'}</span>, <span class="blueText">${format(best[0], { type: 'time' })}</span> | At: <span class="blueText">${format(best[4], { type: 'time' })}</span>`;
                global.debug.historyEnd = total;
            }
        } else if (subtab === 'Stats') {
            getId('firstPlay').textContent = new Date(player.time.started).toLocaleString();
            getId('offlineStorage').style.display = player.challenges.supervoid[3] >= 4 ? '' : 'none';
            const strangeletsUnlocked = vacuum ? strangeness[5][8] >= 1 : strangeness[6][3] >= 1;
            getId('exportStrangeletsMax').style.display = strangeletsUnlocked || player.time.export[2] > 0 ? '' : 'none';
            getId('exportCosmonMax').style.display = player.inflation.ends[1] >= 1 ? '' : 'none';
            getId('strange1Stats').style.display = strangeletsUnlocked || player.strange[1].total[vacuum ? 0 : 1] > 0 ? '' : 'none';
            const galaxy = player.researchesExtra[5][0] >= 1 || (player.buildings[5][3].total[vacuum ? 0 : 1].moreThan(0) && (vacuum || player.milestones[4][1] >= 8) && strangeness[5][3] >= 1);
            getId('building3S5Stats').style.display = galaxy ? '' : 'none';
            if (active === 1) {
                getId('dischargeStatTrue').style.display = player.discharge.current !== global.dischargeInfo.total ? '' : 'none';
                if (vacuum) {
                    getId('energyGainStage5').style.display = strangeness[5][3] >= 1 ? '' : 'none';
                    getId('energyGainStage5Build3').style.display = galaxy ? '' : 'none';
                }
            } else if (active === 2) {
                getId('rainStat').style.display = player.researchesExtra[2][1] >= 1 ? '' : 'none';
                getId('stormStat').style.display = player.researchesExtra[2][2] >= 1 ? '' : 'none';
            } else if (active === 3) {
                getId('currentRankTrue').style.display = global.accretionInfo.effective !== player.accretion.rank ? '' : 'none';
                getId('rankScaleStat').style.display = strangeness[3][9] >= 2 ? '' : 'none';
                for (let i = 1; i <= (vacuum ? 7 : 5); i++) { getId(`rankStat${i}`).style.display = player.accretion.rank >= i ? '' : 'none'; }
                if (vacuum) { getId('rankStat0').style.display = strangeness[2][9] >= 1 ? '' : 'none'; }
            } else if (active === 4) {
                getId('collapseBoost').style.display = strangeness[4][4] < 3 && (highest >= 17 || upgrades[4][0] === 1) ? '' : 'none';
                if (strangeness[4][4] < 3) {
                    const auto2 = player.strangeness[4][4] >= 2;
                    getId('star1Stat').style.display = !auto2 && player.buildings[4][2].created ? '' : 'none';
                    getId('star2Stat').style.display = !auto2 && player.buildings[4][3].created ? '' : 'none';
                    getId('star3Stat').style.display = !auto2 && player.buildings[4][4].created ? '' : 'none';
                    getId('gammaRayStat').style.display = !auto2 && (player.researchesExtra[5][0] >= 1 || player.collapse.stars[2] >= 1) ? '' : 'none';
                    getId('quasarStat').style.display = player.researchesExtra[5][0] >= 1 ? '' : 'none';
                }
            } else if (active === 5) {
                const stable = vacuum || (player.challenges.active === 1 ? player.toggles.stability : player.tree[0][4] >= 1 && player.tree[1][9] >= 1);
                getId('mergeBoost').style.display = stable && (upgrades[5][3] === 1 || (highest >= 19 && (vacuum ? strangeness[3][9] >= 1 : player.milestones[5][1] >= 8))) ? '' : 'none';
                getId('galaxyBase').style.display = galaxy ? '' : 'none';
                if (stable) {
                    getId('merge1Stat').style.display = player.researchesExtra[5][1] >= 1 ? '' : 'none';
                    getId('merge2Stat').style.display = player.researchesExtra[5][4] >= 1 ? '' : 'none';
                }
            } else if (active === 6) {
                getId('nucleationBoost').style.display = upgrades[6][0] === 1 || (highest >= 23 && strangeness[6][3] >= 1) ? '' : 'none';
                getId('darkEnergyGainStats').style.display = upgrades[6][0] === 1 || (highest >= 23 && strangeness[6][3] >= 1) ? '' : 'none';
                if (strangeness[6][3] >= 1) {
                    getId('quintessenceStat').style.display = player.researchesExtra[6][3] >= 1 ? '' : 'none';
                }
            }
            if (highest < 11) { getId('building0S1Stats').style.display = active === 1 ? '' : 'none'; }
            if (highest < 19) {
                if (highest < 11) { getId('building0S1Stats').style.display = active === 1 ? '' : 'none'; }
                if (highest < 17) {
                    getId('building5S1Stats').style.display = upgrades[1][8] === 1 || (vacuum ? player.stage.current >= 2 : highest >= 11) ? '' : 'none';
                    getId('building0S2Stats').style.display = (vacuum ? player.researchesExtra[1][2] >= 2 : highest >= 12 || active === 2) ? '' : 'none';
                    getId('building1S2Stats').style.display = (vacuum ? player.researchesExtra[1][2] >= 2 : highest >= 12 || active === 2) ? '' : 'none';
                    getId('building0S3Stats').style.display = (vacuum ? player.stage.current >= 2 : highest >= 13 || active === 3) ? '' : 'none';
                    getId('building0S4Stats').style.display = (vacuum ? player.stage.current >= 4 : highest >= 14 || active >= 4) ? '' : 'none';
                    getId('dischargeStat').style.display = upgrades[1][5] === 1 || (!vacuum && highest >= 11) ? '' : 'none';
                    getId('vaporizationBoost').style.display = upgrades[2][2] === 1 || (!vacuum && highest >= 11) ? '' : 'none';
                    getId('dropsThisStage').style.display = !vacuum && highest >= 11 ? '' : 'none';
                    getId('stardustThisStage').style.display = !vacuum && highest >= 11 ? '' : 'none';
                    for (let s = 1; s <= (vacuum ? 4 : 1); s++) {
                        for (let i = 2; i < global.buildingsInfo.maxActive[s]; i++) {
                            getId(`energyGainStage${s}Build${i + (vacuum ? 0 : 2)}`).style.display = player.buildings[s][i].created || (!vacuum && highest >= 11) ? '' : 'none';
                        }
                    }
                }
                if (vacuum) { //No way to reshow it until Vacuum reset
                    getId('energyGainStage2').style.display = highest >= 17 || player.researchesExtra[1][2] >= 2 ? '' : 'none';
                    getId('energyGainStage3').style.display = highest >= 17 || player.stage.current >= 2 ? '' : 'none';
                    getId('energyGainStage4').style.display = highest >= 17 || player.stage.current >= 4 ? '' : 'none';
                }
            }
        }
    }

    if (globalSave.SRSettings[0]) {
        for (const element of getClass('hasTitle')) { element.ariaDescription = element.dataset.title as string; }
    }
};
export const visualProgressUnlocks = () => {
    const highest = player.progress.main;
    const vacuum = player.inflation.vacuum;

    getId('upgradeTabBtn').style.display = highest >= 1 ? '' : 'none';
    getId('strangenessTabBtn').style.display = highest >= 16 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('inflationTabBtn').style.display = highest >= 19 ? '' : 'none';
    getId('createAllFooter').style.display = highest >= 1 ? '' : 'none';
    getId('reset1Main').style.display = highest >= 16 || (!vacuum && highest >= 2) ? '' : 'none';
    getId('reset2Main').style.display = highest >= 20 ? '' : 'none';
    getId('stageRewardOld').style.display = highest < 10 ? '' : 'none';
    getId('stageRewardNew').style.display = highest >= 10 ? '' : 'none';
    getId('verse0True').style.display = highest >= 21 ? '' : 'none';
    getId('stageTime').classList[highest >= 19 ? 'add' : 'remove']('hasTitle');
    getId('universeTime').classList[highest >= 19 ? 'add' : 'remove']('hasTitle');
    getId('globalSpeed').style.display = highest >= 19 ? '' : 'none';
    getId('challenge2').style.display = highest >= 22 ? '' : 'none';
    (getId('voidRewardsHead') as HTMLButtonElement).disabled = highest < 20;
    getId('voidReward6').style.display = highest >= 24 ? '' : 'none';
    getId('vacuumResets').style.display = highest >= 15 ? '' : 'none';
    getId('vacuumState').style.display = highest >= 15 ? '' : 'none';
    getId('vacuumTime').classList[highest >= 19 ? 'add' : 'remove']('hasTitle');
    getId('researchAuto3').style.display = highest >= 19 ? '' : 'none';
    getId('toggleHover0').style.display = highest >= 3 ? '' : 'none';
    getId('toggleMax0').style.display = highest >= 7 ? '' : 'none';
    getId('strangenessVisibility').style.display = highest >= 19 ? '' : 'none';
    for (let s = 2; s <= 4; s++) {
        const unlocked = highest >= s + 10;
        if (global.debug.MDStrangePage === null) { getId(`strangenessSection${s}`).style.display = unlocked ? '' : 'none'; }
        if (globalSave.MDSettings[0]) { getId(`strangenessPage${s}`).style.display = unlocked ? '' : 'none'; }
        getId(`milestone1Stage${s}Div`).style.display = unlocked ? '' : 'none';
        getId(`milestone2Stage${s}Div`).style.display = unlocked ? '' : 'none';
    }
    if (globalSave.MDSettings[0]) {
        getId('toggleHover1').style.display = highest >= 19 ? '' : 'none';
        getId('toggleMax1').style.display = highest >= 19 ? '' : 'none';
        getId('createAllStrangeness').style.display = highest >= 19 ? '' : 'none';
    } else { getId('strangenessToggles').style.display = highest >= 19 ? '' : 'none'; }
    getId('cosmon1').style.display = highest >= 20 ? '' : 'none';
    getId('cosmon2').style.display = highest >= 25 ? '' : 'none';
    getId('cosmonGain').style.display = highest >= 20 ? '' : 'none';
    getId('cosmonRate').style.display = highest >= 20 ? '' : 'none';
    getId('inflation4Tree1').style.display = highest >= 20 ? '' : 'none';
    getId('inflation5Tree1').style.display = highest >= 20 ? '' : 'none';
    getId('inflationTree2').style.display = highest >= 20 ? '' : 'none';
    getId('inflation10Tree2').style.display = highest >= 24 ? '' : 'none';
    getId('inflationTree3').style.display = highest >= 25 ? '' : 'none';
    getId('inflationSupervoid').style.display = highest >= 20 ? '' : 'none';
    getId('endMilestone1').style.display = highest >= 20 ? '' : 'none';
    getId('endMilestone2').style.display = highest >= 20 ? '' : 'none';
    getId('endMilestone3').style.display = highest >= 20 ? '' : 'none';
    getQuery('#resetToggles span').style.display = highest >= 17 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('stageToggleReset').style.display = highest >= 16 || (!vacuum && highest >= 2) ? '' : 'none';
    getId('stageAutoFalse').style.display = highest >= 19 || !vacuum ? '' : 'none';
    getId('endToggleReset').style.display = highest >= 20 ? '' : 'none';
    getId('vaporizationLimit').style.display = highest >= 15 ? '' : 'none';
    getId('collapseCapped').style.display = highest >= 15 ? '' : 'none';
    getId('mergeVacuumClear').style.display = highest >= 24 ? '' : 'none';
    getId('exportReward').style.display = highest >= 17 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('themeArea').style.display = highest >= 3 || globalSave.theme !== null ? '' : 'none';
    getId('switchTheme2').style.display = highest >= 3 ? '' : 'none';
    getId('switchTheme3').style.display = highest >= 5 ? '' : 'none';
    getId('switchTheme4').style.display = highest >= 7 ? '' : 'none';
    getId('switchTheme5').style.display = highest >= 10 ? '' : 'none';
    getId('switchTheme6').style.display = highest >= 18 ? '' : 'none';
    getId('switchThemeQuantum').style.display = highest >= 20 && !global.april.clickedQ ? '' : 'none';
    getId('saveFileNameStage').style.display = highest >= 2 ? '' : 'none';
    getId('saveFileNameStrange').style.display = highest >= 17 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('saveFileNameVacuum').style.display = highest >= 15 ? '' : 'none';
    getId('saveFileNameUniverse').style.display = highest >= 18 ? '' : 'none';
    getId('saveFileNameInflaton').style.display = highest >= 19 ? '' : 'none';
    getId('saveFileNameCosmon').style.display = highest >= 21 ? '' : 'none';
    getId('forceShow').style.display = highest >= 17 ? '' : 'none';
    getId('autoStageSwitch').style.display = highest >= 15 ? '' : 'none';
    getId('elementsAsTab').style.display = highest >= 7 ? '' : 'none';
    getId('endHistory').style.display = highest >= 21 ? '' : 'none';
    getId('endResets').style.display = highest >= 21 ? '' : 'none';
    getId('exportStats').style.display = highest >= 17 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('stageResets').style.display = highest >= 17 || (!vacuum && highest >= 3) ? '' : 'none';
    getId('building0S6Stats').style.display = highest >= 19 ? '' : 'none';
    getId('strange0StatVacuum').style.display = highest >= 19 ? '' : 'none';
    getId('strange1StatVacuum').style.display = highest >= 19 ? '' : 'none';
    getId('universesExtraStats').style.display = highest >= 21 ? '' : 'none';
    getId('trueUniversesLow').style.display = highest >= 24 ? '' : 'none';
    getId('verseStats').style.display = highest >= 19 ? '' : 'none';
    getId('verse1Stat').style.display = highest >= 25 ? '' : 'none';
    getId('strangeAllStats').style.display = highest >= 17 || (!vacuum && highest >= 11) ? '' : 'none';
    getId('inflatonStats').style.display = highest >= 19 ? '' : 'none';
    getId('cosmon1Stat').style.display = highest >= 21 ? '' : 'none';
    getId('cosmon2Stat').style.display = highest >= 25 ? '' : 'none';
    getId('energyGainStats').style.display = highest >= 1 ? '' : 'none';
    if (highest >= 3) { getId('toggleAll').style.display = ''; }
    if (highest >= 11) { getId('building0S1Stats').style.display = ''; }
    if (highest >= 15) {
        getId('strange0').style.cursor = '';
        getId('stageAutoInterstellar1').style.display = '';
        getId('stageAutoInterstellar2').style.display = '';
    } else { assignInnerHTML('#mergeFalse', 'Attempt to <span class="darkvioletText">Merge</span> <span class="grayText">Galaxies</span> together to create even bigger Structures. Might have severe consequences'); }
    if (highest >= 17) {
        getId('resets').style.display = '';
        getId('researches').style.display = '';
        getId('resetToggles').style.display = '';
        getId('dischargeToggleReset').style.display = '';
        getId('vaporizationToggleReset').style.display = '';
        getId('rankToggleReset').style.display = '';
        getId('collapseToggleReset').style.display = '';
        getId('autoTogglesUpgrades').style.display = '';
        getId('autoElMain').style.display = '';
        getId('autoUMain').style.display = '';
        getId('autoRMain').style.display = '';
        getId('autoEMain').style.display = '';
        getId('globalStatsButton').style.display = '';
        getId('building5S1Stats').style.display = '';
        getId('building0S2Stats').style.display = '';
        getId('building1S2Stats').style.display = '';
        getId('building0S3Stats').style.display = '';
        getId('building0S4Stats').style.display = '';
        getId('dischargeStat').style.display = '';
        getId('vaporizationBoost').style.display = '';
        getId('dropsThisStage').style.display = '';
        getId('stardustThisStage').style.display = '';
        for (let i = 1; i <= 6; i++) {
            getId(`toggleBuilding${i}`).style.display = '';
            if (i === 1) { continue; }
            getId(`energyGainStage2Build${i}`).style.display = '';
            if (i > 5) { continue; }
            if (i >= 4) { getId(`energyGainStage1Build${i}`).style.display = ''; }
            getId(`energyGainStage3Build${i}`).style.display = '';
            getId(`energyGainStage4Build${i}`).style.display = '';
        }
    }
    if (highest >= 18) {
        getId('stageSelect').style.display = '';
        getId('vaporizationExtra').style.display = '';
        getId('mergeToggleReset').style.display = '';
        getId('saveFileNameGalaxy').style.display = '';
    }
    if (highest >= 19) {
        getId('toggleAuto0').style.display = '';
        getId('toggleAuto0Info').style.display = '';
        getId('stageAutoMerge').style.display = '';
        getId('toggleAuto1').style.display = '';
        getId('toggleAuto2').style.display = '';
        getId('toggleAuto2Info').style.display = '';
        getId('toggleAuto3').style.display = '';
        getId('toggleAuto4').style.display = '';
        getId('toggleAuto4Info').style.display = '';
        getId('toggleAuto9').style.display = '';
        getId('toggleAuto9Info').style.display = '';
    }
    if (highest >= 24) {
        getId('voidReward2').style.display = '';
        getId('voidReward3').style.display = '';
        getId('voidReward4').style.display = '';
        getId('voidReward5').style.display = '';
        getId('challenge3').style.display = '';
        getId('nucleationToggleReset').style.display = '';
    }

    if (specialHTML.bigWindow === 'hotkeys') {
        getId('stageRightHotkey').style.display = highest >= 9 ? '' : 'none';
        getId('stageLeftHotkey').style.display = highest >= 9 ? '' : 'none';
        getId('enterChallengeHotkey').style.display = highest >= 17 ? '' : 'none';
        getId('exitChallengeHotkey').style.display = highest >= 17 ? '' : 'none';
        getId('universeHotkey').style.display = highest >= 18 ? '' : 'none';
        getId('loadoutIHotkey').style.display = highest >= 19 ? '' : 'none';
        getId('multiverseHotkey').style.display = highest >= 25 ? '' : 'none';
        getId('toggleUniverseHotkey').style.display = highest >= 25 ? '' : 'none';
        getId('createAllHotkey').style.display = highest >= 1 ? '' : 'none';
        getId('strangenessHotkey').style.display = highest >= 11 ? '' : 'none';
        getId('toggleStrangenessHotkey').style.display = highest >= 19 ? '' : 'none';
        getId('stageHotkey').style.display = highest >= 16 || (!vacuum && highest >= 2) ? '' : 'none';
        getId('supervoidHotkey').style.display = highest >= 20 ? '' : 'none';
        getId('endHotkey').style.display = highest >= 20 ? '' : 'none';
        getId('toggleMergeHotkey').style.display = highest >= 18 ? '' : 'none';
        getId('toggleNucleationHotkey').style.display = highest >= 24 ? '' : 'none';
        if (globalSave.MDSettings[0]) { getId('stageSwipe').style.display = highest >= 9 ? '' : 'none'; }
        if (highest >= 3) {
            getId('autoTogglesHeader').style.display = '';
            getId('toggleStructureHotkey').style.display = '';
            getId('toggleAllHotkey').style.display = '';
        }
        if (highest >= 17) {
            getId('toggleUpgradesHotkey').style.display = '';
            getId('dischargeHotkey').style.display = '';
            getId('vaporizationHotkey').style.display = '';
            getId('rankHotkey').style.display = '';
            getId('collapseHotkey').style.display = '';
        }
        if (highest >= 18) {
            getId('toggleStageHotkey').style.display = '';
            getId('toggleDischargeHotkey').style.display = '';
            getId('toggleVaporizationHotkey').style.display = '';
            getId('toggleRankHotkey').style.display = '';
            getId('toggleCollapseHotkey').style.display = '';
            getId('galaxyHotkey').style.display = '';
            getId('mergeHotkey').style.display = '';
        }
        if (highest >= 23) { getId('nucleationHotkey').style.display = ''; }
    } else if (specialHTML.bigWindow === 'globalStats') {
        getId('globalStatsAbyssSection').style.display = highest >= 19 ? '' : 'none';
        getId('tachyons').style.display = highest >= 25 ? '' : 'none';
        getId('time_left').style.display = highest >= 17 ? '' : 'none';
        if (highest >= 23) {
            getId('dark_energy').style.display = '';
        }
    }
};

export const getUpgradeDescription = (type: 'upgrades' | 'researches' | 'researchesExtra' | 'researchesAuto' | 'ASR' | 'elements' | 'strangeness' | 'milestones' | 'inflation') => {
    if (type === 'inflation') {
        const index = global.lastInflation[0];
        if (index === null) {
            getId('inflationName').textContent = 'Hover to see.';
            getId('inflationEffect').textContent = 'Hover to see.';
            getId('inflationCost').textContent = 'Inflatons.';
            return;
        }
        const stageIndex = global.lastInflation[1];
        const pointer = global.treeInfo[stageIndex];
        const level = player.tree[stageIndex][index];

        getId('inflationName').textContent = `${stageIndex === 0 && global.loadoutsInfo.open ? `#${index + 1}. ` : ''}${pointer.name[index]}. (Level ${format(level)} out of ${format(pointer.max[index])})`;
        getId('inflationEffect').textContent = pointer.effectText[index]();
        if (level >= pointer.max[index]) {
            getId('inflationCost').textContent = 'Maxed.';
        } else {
            let newLevel = 1 + level;
            let cost = pointer.cost[index];
            if (player.toggles.max[2] !== global.hotkeys.shift && stageIndex !== 2) {
                while (pointer.max[index] > newLevel) {
                    const check = cost + calculateTreeCost(index, stageIndex, newLevel);
                    if (player.cosmon[stageIndex].current < check) { break; }
                    cost = check;
                    newLevel++;
                }
            }
            getId('inflationCost').textContent = `${format(cost)} ${global.inflationInfo.name[stageIndex]}.${stageIndex === 2 ? ` (Resets all ${global.inflationInfo.name[stageIndex]})` : newLevel - level > 1 ? ` [x${newLevel - level}]` : ''}`;
        }
    } else if (type === 'strangeness') {
        const index = global.lastStrangeness[0];
        const extraHTML = getId('strangenessExtra');
        if (index === null) {
            extraHTML.textContent = '';
            getId('strangenessName').textContent = 'Hover to see.';
            getId('strangenessEffect').textContent = 'Hover to see.';
            getId('strangenessCost').textContent = 'Strange quarks.';
            return;
        }
        const stageIndex = global.lastStrangeness[1];
        const pointer = global.strangenessInfo[stageIndex];
        const level = player.strangeness[stageIndex][index];

        extraHTML.style.color = `var(--${global.stageInfo.textColor[stageIndex]}-text)`;
        extraHTML.textContent = `${global.stageInfo.word[stageIndex]}. `;
        getId('strangenessName').textContent = `${pointer.name[index]}. (Level ${format(level)} out of ${format(pointer.max[index])})`;
        getId('strangenessEffect').textContent = pointer.effectText[index]();
        if (level >= pointer.max[index]) {
            getId('strangenessCost').textContent = 'Maxed.';
        } else if (player.challenges.active === 1 && stageIndex < 4 && player.milestones[stageIndex][1] >= (stageIndex === 1 ? 6 : 7)) {
            getId('strangenessCost').textContent = `${global.stageInfo.word[stageIndex]} is removed from the reset cycle.`;
        } else {
            const costIndex = !player.inflation.vacuum && stageIndex === 6 && index !== 3 ? 1 : 0;
            let newLevel = 1 + level;
            let cost = pointer.cost[index];
            if (player.toggles.max[1] !== global.hotkeys.shift) {
                while (pointer.max[index] > newLevel) {
                    const check = cost + calculateStrangenessCost(index, stageIndex, newLevel);
                    if (player.strange[costIndex].current < check) { break; }
                    cost = check;
                    newLevel++;
                }
            }
            getId('strangenessCost').textContent = `${format(cost)} ${global.strangeInfo.name[costIndex]}.${newLevel - level > 1 ? ` [x${newLevel - level}]` : ''}`;
        }
    } else if (type === 'milestones') {
        const index = global.lastMilestone[0];
        const extraHTML = getId('milestonesExtra');
        const multilineID = getId('milestonesMultiline');
        if (index === null) {
            extraHTML.textContent = '';
            getId('milestonesName').textContent = 'Hover to see.';
            assignInnerHTML(multilineID, `<p class="orchidText">Requirement: <span class="greenText">Hover to see.</span></p>
            <p class="blueText">Time limit: <span class="greenText">Hover to see.</span></p>
            <p class="darkvioletText">Effect: <span class="greenText">Hover to see.</span></p>`);
            return;
        }
        const stageIndex = global.lastMilestone[1];
        const pointer = global.milestonesInfo[stageIndex];
        const level = player.milestones[stageIndex][index];

        let text;
        extraHTML.style.color = `var(--${global.stageInfo.textColor[stageIndex]}-text)`;
        extraHTML.textContent = `${global.stageInfo.word[stageIndex]}. `;
        getId('milestonesName').textContent = `${pointer.name[index]}. (Tier ${format(player.inflation.vacuum ? level : Math.min(level, pointer.scaling[index].length), { padding: 'exponent' })}${player.inflation.vacuum ? '' : ` out of ${pointer.scaling[index].length}`}${level !== pointer.recent[index] ? `, +${format(level - pointer.recent[index], { padding: 'exponent' })} recently` : ''})`;
        if (player.inflation.vacuum) {
            const isActive = player.challenges.active === 0 && player.tree[0][4] >= 1;
            text = `<p class="orchidText">Requirement: <span class="greenText">${pointer.needText[index]()}</span></p>
            <p class="blueText">Time limit: <span class="greenText">${format(global.challengesInfo[0].time - (isActive ? player.time[player.toggles.supervoid ? 'vacuum' : 'stage'] : 0), { type: 'time' })} ${isActive ? 'remains ' : ''}to increase this tier within Void.</span></p>
            <p class="darkvioletText">Effect: <span class="greenText">${pointer.rewardText[index]()}</span>${player.tree[0][4] < 1 ? ' <span class="redText">(Disabled)</span>' : ''}</p>`;
        } else if (level < pointer.scaling[index].length) {
            const timeLimit = global.stageInfo.activeAll.includes(stageIndex === 5 ? 4 : stageIndex) && (player.tree[0][4] < 1 || player.challenges.active === 1);
            text = `<p class="orchidText">Requirement: <span class="greenText">${pointer.needText[index]()}</span></p>
            <p class="blueText">Time limit: <span class="greenText">${format(pointer.reward[index] - (timeLimit ? player.time.stage : 0), { type: 'time' })} ${timeLimit ? 'remains ' : ''}to complete this tier within ${global.stageInfo.word[index === 0 && stageIndex === 5 ? 4 : stageIndex]} Stage.</span></p>
            <p class="darkvioletText">Effect: <span class="greenText">${player.progress.main >= 15 ? `${pointer.rewardText[index]()}\n${index === 2 ? 'New reward is unlocked with every tier' : 'Unlocked'}` : 'Main reward will be unlocked'}${index === 2 ? '' : `${pointer.scaling[index].length - level} more tiers`}.</span></p>`;
        } else { text = `<p class="darkvioletText">Effect: <span class="greenText">${pointer.rewardText[index]()}</span></p>`; }

        assignInnerHTML(multilineID, text);
    } else if (type === 'elements') {
        const index = global.lastElement;
        if (index === null) {
            getId('elementsName').textContent = 'Hover to see.';
            getId('elementsEffect').textContent = 'Hover to see.';
            getId('elementsCost').textContent = 'Stardust.';
            return;
        }
        const pointer = global.elementsInfo;
        const level = index > 28 ? 4 : index > 26 ? 3 : index > 10 ? 0 : index > 5 ? 2 : 1;

        getId('elementsName').textContent = `${pointer.name[index]}.`;
        getId('elementsEffect').textContent = player.elements[index] > 0 || (player.progress.element >= index && index !== 0) ? pointer.effectText[index]() : 'Effect is not yet known.';
        getId('elementsCost').textContent = player.elements[index] >= 1 ? 'Maxed.' :
            player.elements[index] > 0 ? 'Awaiting Collapse.' :
            index > 0 && (level === 0 ? player.collapse.stars[1] <= 0 && player.researchesExtra[5][0] < 1 : player.upgrades[4][level] !== 1) ? `Requires ${level === 0 ? 'any amount of Neutron stars' : `'${global.upgradesInfo[4].name[level]}' Interstellar Upgrade`}.` :
            index === 0 ? 'Unknown.' : `${format(pointer.cost[index])} Stardust.${globalSave.MDSettings[0] ? ' (Hold to create)' : ''}`;
    } else {
        const stageIndex = player.stage.active;
        const index = global.lastUpgrade[stageIndex][0];
        if (index === null) {
            getId('upgradesName').textContent = 'Hover to see.';
            getId('upgradesEffect').textContent = 'Hover to see.';
            getId('upgradesCost').textContent = `${global.stageInfo.costName[stageIndex]}.`;
        } else if (type === 'upgrades') {
            const pointer = global[`${type}Info`][stageIndex];
            getId('upgradesName').textContent = `${pointer.name[index]}.`;
            getId('upgradesEffect').textContent = pointer.effectText[index]();
            if (player.upgrades[stageIndex][index] === 1) {
                getId('upgradesCost').textContent = 'Maxed.';
            } else {
                const rankRequirement = stageIndex === 3 ? global.accretionInfo.rankU[index] : stageIndex === 5 && index >= 3 && player.inflation.vacuum ? 7 : 0;
                getId('upgradesCost').textContent = rankRequirement !== 0 && player.accretion.rank < rankRequirement ? `Requires '${global.accretionInfo.rankName[rankRequirement]}' Rank.` :
                    stageIndex === 2 && index === 0 && player.buildings[2][1].true < 1 && player.buildings[2][2].true < 1 && player.inflation.vacuum ? 'Requires any amount of self-made Drops to create.' :
                    stageIndex === 4 && global.collapseInfo.unlockU[index] > player.collapse.mass && player.researchesExtra[5][0] < 1 ? `Unlocked at ${format(global.collapseInfo.unlockU[index])} Mass.` :
                    stageIndex === 6 && index === 0 && player.researches[6][0] < 20 ? `Requires level 20 of '${global.researchesInfo[6].name[0]}' ${global.challengesInfo[2].name} Research.` :
                    `${format(pointer.cost[index])} ${global.stageInfo.costName[stageIndex]}.`;
            }
        } else if (type === 'researches' || type === 'researchesExtra') {
            const pointer = global[`${type}Info`][stageIndex];
            const level = player[type][stageIndex][index];
            if (type === 'researchesExtra' && stageIndex === 4 && index === 0) { pointer.name[0] = ['Nova', 'Supernova', 'Hypernova'][Math.min(level, 2)]; }

            getId('upgradesName').textContent = `${pointer.name[index]}. (Level ${format(level)} out of ${format(pointer.max[index])})`;
            getId('upgradesEffect').textContent = pointer.effectText[index]();
            if (level >= pointer.max[index]) {
                getId('upgradesCost').textContent = 'Maxed.';
            } else {
                let rankRequirement = 0;
                if (stageIndex === 3) {
                    rankRequirement = global.accretionInfo[type === 'researches' ? 'rankR' : 'rankE'][index];
                } else if (player.inflation.vacuum) {
                    if (stageIndex === 1) {
                        if (type === 'researchesExtra' && (index === 4 || index === 5)) { rankRequirement = 6; }
                    } else if (stageIndex === 5) {
                        if (index >= (type === 'researches' ? 2 : 1)) { rankRequirement = 7; }
                    } else if (stageIndex === 2) {
                        if (type === 'researchesExtra') {
                            if (index === 3) {
                                rankRequirement = 6;
                            } else if (index === 4) {
                                rankRequirement = 7;
                            }
                        }
                    }
                }
                if (rankRequirement !== 0 && player.accretion.rank < rankRequirement) {
                    getId('upgradesCost').textContent = `Requires '${global.accretionInfo.rankName[rankRequirement]}' Rank.`;
                } else if ((stageIndex === 1 || stageIndex === 3) && type === 'researchesExtra' && index === (stageIndex === 1 ? 1 : 4) && player.researchesExtra[1][2] < 2) {
                    getId('upgradesCost').textContent = "Requires level 2 of 'Accretion' Energy Research.";
                } else if (stageIndex === 4 && type === 'researches' && global.collapseInfo.unlockR[index] > player.collapse.mass && player.researchesExtra[5][0] < 1) {
                    getId('upgradesCost').textContent = `Unlocked at ${format(global.collapseInfo.unlockR[index])} Mass.`;
                } else if (stageIndex === 4 && player.researchesExtra[5][0] < 1 && ((player.collapse.stars[0] <= 0 && (type === 'researches' ? index === 3 : index === 1 || index === 2)) ||
                    (player.collapse.stars[1] <= 0 && type === 'researchesExtra' && index === 3) ||
                    (player.collapse.stars[2] <= 0 && (type === 'researches' ? index === 4 || index === 5 : index === 4)))) {
                    getId('upgradesCost').textContent = `Requires any amount of ${['Red giants', 'Neutron stars', 'Black holes'][(type === 'researches' ? index === 3 : index === 1 || index === 2) ? 0 : type === 'researchesExtra' && index === 3 ? 1 : 2]}.`;
                } else if (stageIndex === 5 && type === 'researchesExtra' && player.strangeness[5][3] < 1) {
                    getId('upgradesCost').textContent = "Requires 'Gravitational bound' Strangeness.";
                } else if (stageIndex === 6 && player.upgrades[6][0] !== 1 && type === 'researches' && (index === 1 || index === 2) && player.researches[6][0] < (index === 1 ? 10 : 12)) {
                    getId('upgradesCost').textContent = `Requires level ${index === 1 ? 10 : 12} of '${global.researchesInfo[6].name[0]}' ${global.challengesInfo[2].name} Research.`;
                } else {
                    let newLevels = 1;
                    let cost = pointer.cost[index];
                    const tillMax = pointer.max[index] - level;
                    if (tillMax > 1 && (player.toggles.max[0] !== global.hotkeys.shift)) {
                        const scaling = pointer.scaling[index] as number;
                        if (typeof cost === 'number') {
                            const currency = player[stageIndex === 1 ? 'discharge' : 'darkness'].energy;
                            if (stageIndex === 1 && (player.challenges.supervoid[3] >= 5 || player.accretion.rank >= 6) && player.strangeness[1][9] >= 1) {
                                newLevels = Math.min(Math.max(Math.floor((currency - cost) / scaling + 1), 1), tillMax);
                                if (newLevels > 1) { cost += (newLevels - 1) * scaling; }
                            } else {
                                const simplify = cost - scaling / 2;
                                newLevels = Math.min(Math.max(Math.floor(((simplify ** 2 + 2 * scaling * currency) ** 0.5 - simplify) / scaling), 1), tillMax);
                                if (newLevels > 1) { cost = newLevels * (newLevels * scaling / 2 + simplify); }
                            }
                        } else {
                            const scalingMinus = typeof scaling === 'number' ? scaling - 1 : scaling;
                            const currency = player.buildings[stageIndex === 5 ? 4 : stageIndex][stageIndex === 2 ? 1 : 0].current;
                            newLevels = Math.min(Math.max(Math.floor(new Overlimit(currency).multiply(scalingMinus).divide(cost).plus(1).log(scaling).toNumber()), 1), tillMax);
                            if (newLevels > 1) { cost = new Overlimit(scaling).power(newLevels).minus(1).divide(scalingMinus).multiply(cost); }
                        }
                    }

                    getId('upgradesCost').textContent = `${format(cost)} ${stageIndex === 6 && type === 'researchesExtra' ? `${global.april.dark} energy` : global.stageInfo.costName[stageIndex]}.${newLevels > 1 ? ` [x${newLevels}]` : ''}`;
                }
            }
        } else if (type === 'researchesAuto') {
            const pointer = global.researchesAutoInfo;
            let level = player.researchesAuto[index];

            getId('upgradesName').textContent = `${pointer.name[index]}. (Level ${level} out of ${pointer.max[index]})`;
            getId('upgradesEffect').textContent = pointer.effectText[index]();
            if (level >= pointer.max[index]) {
                getId('upgradesCost').textContent = 'Maxed.';
            } else if (index === 1 && player.accretion.rank < 6) {
                getId('upgradesCost').textContent = "Requires 'Protostar' Rank.";
            } else {
                const autoStage = pointer.autoStage[index][level];
                if (index === 1) { //Level from here can only be used for cost
                    if (player.strangeness[4][6] >= 1) { level--; }
                } else if (index === 2) {
                    if (player.strangeness[1][4] >= 1) { level--; }
                    if (player.strangeness[2][4] >= 1) { level--; }
                    if (player.strangeness[3][4] >= 1) { level--; }
                    if (player.strangeness[4][4] >= 1) { level--; }
                    if (player.inflation.vacuum) { level++; }
                }
                if (index === 1 && player.strangeness[4][6] >= 1) { level = Math.max(level - 1, 0); }
                getId('upgradesCost').textContent = `${format(pointer.costRange[index][Math.max(level, 0)])} ${global.stageInfo.costName[autoStage]}.${!(autoStage === stageIndex || (stageIndex === 5 && autoStage === 4)) ? ` (Requires to be in the ${global.stageInfo.word[autoStage]})` : ''}`;
            }
        } else if (type === 'ASR') {
            const pointer = global.ASRInfo;
            const level = player.ASR[stageIndex];

            getId('upgradesName').textContent = `${pointer.name}. (Level ${level} out of ${pointer.max[stageIndex]})`;
            getId('upgradesEffect').textContent = pointer.effectText();
            getId('upgradesCost').textContent = level >= pointer.max[stageIndex] ? 'Maxed.' : `${format(pointer.costRange[stageIndex][level])} ${global.stageInfo.costName[stageIndex]}.`;
        }
    }
};

export const getChallengeDescription = () => {
    const index = global.lastChallenge[0];
    const info = global.challengesInfo[index];
    const nameID = getId('challengeName');
    nameID.textContent = index === 0 && global.april.ultravoid !== null ? 'Ultravoid' : index === 1 && global.april.quantum ? 'Quantum Vacuum' : info.name;
    nameID.style.color = `var(--${info.color}-text)`;
    getId('challengeActive').style.display = player.challenges.active === index || (index === 2 && player.strangeness[6][3] >= 1) ? '' : 'none';
    const text = `<p class="whiteText">${info.description()}</p>
    <article><h4 class="${info.color}Text bigWord">Effects:</h4>
    <div>${info.effectText()}</div></article>`;
    const timerActive = player.challenges.active === index || index === 2;
    getQuery('#challengeTimeLimit > span').textContent = timerActive ? 'Remaining time' : 'Time limit';
    getQuery('#challengeTimeLimit > span:last-of-type').textContent = format((index === 0 && global.april.ultravoid !== null ? 30 : index === 1 && global.april.quantum ? 3.1556952e16 : info.time) - (timerActive ? (index === 2 ? player.inflation.age : player.time[info.resetType]) : 0), { type: 'time' });
    assignInnerHTML('#challengeMultiline', text);
};

export const getChallengeRewards = () => {
    let text = '<p class="greenText center">'; //Need to be closed
    if (global.lastChallenge[0] === 0) {
        const info = global.challengesInfo[0];

        const stage = global.lastChallenge[1];
        const supervoid = global.sessionToggles[0];
        const rewardText = info.rewardText[supervoid ? 1 : 0][stage];
        const current = stage === 6 ? player.verses[0].true[supervoid ? 3 : 2] : player.challenges[supervoid ? 'supervoidMax' : 'void'][stage];
        const best = stage === 6 && supervoid ? player.verses[0].true[3] : (supervoid ? player.challenges.supervoid : player.progress.void)[stage];
        const arrayMax = player.challenges[supervoid ? 'supervoid' : 'void'];
        const total = 1 + arrayMax[1] + arrayMax[2] + arrayMax[3] + arrayMax[4] + arrayMax[5];
        getId('voidRewardsHead').textContent = `${supervoid ? 'Supervoid' : 'Void'} rewards:`;
        text += `${stage === 6 ? `${current} ${supervoid ? 'Supervoid' : 'Void'} Universes, they do not count as Challenge rewards\nCurrent Inflaton gain from creating related Universe is ${current + 1}` : `All rewards are located in the '${supervoid ? 'Inflation' : 'Strangeness'}' Tab\nAlso gain ${supervoid ? `a single Inflaton after unlocking ${total - global.inflationInfo.totalSuper} more` : `${total} Strange quarks, which is equal to total`} rewards`}</p>`;
        for (let i = 0; i < rewardText.length; i++) {
            const needText = info.needText[stage][i]();
            if (needText === null) { continue; }
            const unlocked = current > i;
            let failText;
            if (!unlocked && player.challenges.active === 0) {
                if (supervoid && !player.toggles.supervoid) {
                    failText = 'Supervoid only';
                } else if (player.time[supervoid ? 'vacuum' : 'stage'] > info.time) {
                    failText = 'Out of time';
                } else if (stage === 2 && (
                    (i === 2 && player.accretion.rank > 1 && (player.challenges.supervoid[3] < 2 || player.strangeness[3][4] < 2)) ||
                    (i === 3 && player.strangeness[4][4] < 3 && (player.collapse.mass !== 0.01235 || global.mergeInfo.galaxies !== 0)))) {
                    failText = 'Failed';
                } else if (((stage === 4 && i === 4) || stage === 5) && player.strangeness[5][3] < 1) {
                    failText = 'Missing Strangeness';
                }
            }

            text += `<div><p><span class="${unlocked ? 'greenText' : 'redText'}">→ </span>${needText}${failText !== undefined ? ` <span class="redText">(${failText})</span>` : !unlocked && globalSave.SRSettings[0] ? ' (Not completed)' : ''}</p>
            <p><span class="${unlocked ? 'greenText' : 'redText'}">Reward: </span>${best > i ? (stage === 6 ? rewardText[i].replace('0.5', format(0.5)) : rewardText[i]) : 'Effect is not yet known'}</p></div>`;
        }
    } else if (global.lastChallenge[0] === 1) {
        const info = global.challengesInfo[1];
        const rewardText = info.rewardText[player.toggles.stability ? 1 : 0];
        const needText = info.needText[player.toggles.stability ? 1 : 0];
        const current = player.toggles.stability ? player.verses[0].true[4] : player.challenges.stability;
        const best = player.progress.stability[player.toggles.stability ? 1 : 0];
        text += player.toggles.stability ? `${current} Stable Universes, they do not count as Completions\nCurrent Inflaton gain from creating related Universe is ${current + 1}` : `${current} Completions, can be increased by Merging Galaxies while inside\nAlso gain a single Inflaton after 1 more completion</p>`;
        for (let i = 0; i < rewardText.length; i++) {
            const unlocked = current > i;
            let failText;
            if (!unlocked && player.challenges.active === 1) {
                if (player.time.vacuum > info.time) {
                    failText = 'Out of time';
                }
            }

            text += `<div><p><span class="${unlocked ? 'greenText' : 'redText'}">→ </span>${needText[i]}${failText !== undefined ? ` <span class="redText">(${failText})</span>` : !unlocked && globalSave.SRSettings[0] ? ' (Not completed)' : ''}</p>
            <p><span class="${unlocked ? 'greenText' : 'redText'}">Reward: </span>${best > i ? rewardText[i] : 'Effect is not yet known'}</p></div>`;
        }
    } else {
        const info = global.challengesInfo[2];

        const current = player.verses[0].lowest[0];
        text += `Lowest completion is ${player.inflation.ends[1] >= 1 ? format(player.verses[0].lowest[0]) : 'Infinity'}, completed through Big Rips or Abyss Stage resets\nMost of rewards are related to ${global.challengesInfo[2].name} automatization</p>`;
        for (let i = info.rewardText.length - 1; i >= 0; i--) {
            const unlocked = current <= i;
            let failText;
            if (!unlocked && global.versesInfo.true > i) {
                failText = 'Too many Universes';
            }

            text += `<div><p><span class="${unlocked ? 'greenText' : 'redText'}">→ </span>Complete with ${format(i)} self-made Universes${i === 0 ? ' (WIP)' : ''}${failText !== undefined ? ` <span class="redText">(${failText})</span>` : !unlocked && globalSave.SRSettings[0] ? ' (Not completed)' : ''}</p>
            <p><span class="${unlocked ? 'greenText' : 'redText'}">Reward: </span>${unlocked ? info.rewardText[i] : 'Effect is not yet known'}</p></div>`;
        }
    }
    assignInnerHTML('#challengeRewardsMultiline', text);
};

const visualUpdateUpgrades = (index: number, stageIndex: number, type: 'upgrades' | 'elements') => {
    if (type === 'upgrades') {
        if (stageIndex !== player.stage.active) { return; }

        let color = '';
        const image = getId(`upgrade${index + 1}`);
        if (player.upgrades[stageIndex][index] === 1) {
            if (stageIndex === 1) {
                color = '#008000';
            } else if (stageIndex === 2) {
                color = '#006400';
            } else if (stageIndex === 3) {
                color = '#0000b1';
            } else if (stageIndex === 4) {
                color = '#1f1f8f';
            } else if (stageIndex === 5) {
                color = '#990000';
            } else if (stageIndex === 6) {
                color = '#660000';
            }
            image.tabIndex = globalSave.SRSettings[0] && globalSave.SRSettings[1] ? 0 : -1;
        } else { image.tabIndex = 0; }
        image.style.backgroundColor = color;
    } else if (type === 'elements') {
        const image = getId(`element${index}`);
        if (player.elements[index] >= 1) {
            image.classList.remove('awaiting');
            image.classList.add('created');
            if (index > 0) { image.tabIndex = globalSave.SRSettings[0] && globalSave.SRSettings[1] ? 0 : -1; }
        } else {
            image.classList[player.elements[index] > 0 ? 'add' : 'remove']('awaiting');
            image.classList.remove('created');
            if (index > 0) { image.tabIndex = 0; }
        }
    }
};

const visualUpdateResearches = (index: number, stageIndex: number, type: 'researches' | 'researchesExtra' | 'researchesAuto' | 'ASR' | 'strangeness' | 'inflation') => {
    let max: number;
    let level: number;
    let textPointer: string;
    if (type === 'researches' || type === 'researchesExtra') {
        if (stageIndex !== player.stage.active) { return; }
        max = global[`${type}Info`][stageIndex].max[index];
        level = player[type][stageIndex][index];

        textPointer = `#research${type === 'researches' ? '' : 'Extra'}${index + 1}`;
    } else if (type === 'researchesAuto') {
        max = global.researchesAutoInfo.max[index];
        level = player.researchesAuto[index];

        textPointer = `#researchAuto${index + 1}`;
    } else if (type === 'ASR') {
        if (stageIndex !== player.stage.active) { return; }
        max = global.ASRInfo.max[stageIndex];
        level = player.ASR[stageIndex];

        textPointer = '#ASR';
    } else if (type === 'strangeness') {
        max = global.strangenessInfo[stageIndex].max[index];
        level = player.strangeness[stageIndex][index];

        textPointer = `#strange${index + 1}Stage${stageIndex}`;
    } else /*if (type === 'inflation')*/ {
        max = global.treeInfo[stageIndex].max[index];
        level = player.tree[stageIndex][index];

        textPointer = `#inflation${index + 1}Tree${stageIndex + 1}`;
    }

    let text = '<span class="';
    if (level >= max) {
        text += 'greenText';
        getQuery(`${textPointer} > input`).tabIndex = globalSave.SRSettings[0] && globalSave.SRSettings[1] ? 0 : -1;
    } else if (level === 0) {
        text += 'redText';
        getQuery(`${textPointer} > input`).tabIndex = 0;
    } else {
        text += 'orchidText';
        getQuery(`${textPointer} > input`).tabIndex = 0;
    }
    text += `">${format(level, { padding: 'exponent' })}</span>`;
    if (max < 1e3) { text += `/<span class="greenText">${max}</span>`; }

    const mainHTML = getQuery(`${textPointer} > span`);
    if (assignInnerHTML(mainHTML, text)) {
        mainHTML.classList[max < 1e3 ? 'remove' : 'add']('noMaxLevel');
    }
};

const updateRankInfo = () => {
    const rank = player.accretion.rank;
    if (global.debug.rankUpdated === rank) { return; }
    const rankInfo = global.accretionInfo;
    const name = getId('rankName');
    const nameExtra = getId('rankExtra');
    const maxInfoRank = Math.min(rank, player.inflation.vacuum ? 7 : 5);
    cacheImage(getId('rankImage'), `Used_art/${rankInfo.rankImage[maxInfoRank]}`);
    name.textContent = rank > maxInfoRank ? (player.inflation.vacuum ? 'PG' : 'SJ') : rankInfo.rankName[maxInfoRank];
    name.style.color = `var(--${rankInfo.rankColor[maxInfoRank]}-text)`;
    nameExtra.style.display = rank > maxInfoRank ? '' : 'none';
    if (rank > maxInfoRank) { nameExtra.textContent = `+${format(rank - (player.inflation.vacuum ? 7 : 6), { padding: 'exponent' })}`; }
    global.debug.rankUpdated = rank;
};

export const updateCollapsePoints = () => {
    const points = player.collapse.points;
    const array = new Array(points.length);
    for (let i = 0; i < points.length; i++) { array[i] = format(points[i], { type: 'input' }); }
    getId('collapsePoints').textContent = array.length !== 0 ? `${array.join(', ')} or ` : '';
};

const setRemnants = () => {
    if (player.stage.active === 4) {
        const whiteDwarf = player.researchesExtra[4][2] >= 1;
        const src1 = whiteDwarf ? 'White%20dwarf' : 'Red%20giant';
        const img1 = getQuery('#special1 > img') as HTMLImageElement;
        if (specialHTML.cache.innerHTML.get(img1) !== src1) {
            specialHTML.cache.innerHTML.set(img1, src1);
            cacheImage(img1, `Used_art/${src1}.png`);
            img1.alt = whiteDwarf ? 'White dwarfs (Red giants)' : 'Red giants';
            getId('special1').dataset.title = img1.alt;
            getId('special1Cur').style.color = `var(--${whiteDwarf ? 'cyan' : 'red'}-text)`;
        }
        getId('star1Effect').dataset.title = `Boost to ${player.elements[27] >= 1 ? 'Brown dwarfs, ' : ''}Main-sequence${player.elements[33] >= 1 ? ', Red supergiants' : ''}`;

        const quarkStar = player.researchesExtra[4][3] >= 1;
        const src2 = quarkStar ? 'Quark%20star' : 'Neutron%20star';
        const img2 = getQuery('#special2 > img') as HTMLImageElement;
        if (specialHTML.cache.innerHTML.get(img2) !== src2) {
            specialHTML.cache.innerHTML.set(img2, src2);
            cacheImage(img2, `Used_art/${src2}.png`);
            img2.alt = quarkStar ? 'Quark stars (Neutron stars)' : 'Neutron stars';
            getId('special2').dataset.title = img2.alt;
            getId('special2Cur').style.color = 'var(--darkviolet-text)';
            getId('star2Effect').dataset.title = `Boost${quarkStar ? ' and cost decrease' : ''} to Interstellar Stars`;
        }

        if (player.inflation.vacuum) { getId('star3Effect').dataset.title = `Boost to the Solar mass gain${player.researchesExtra[4][4] >= 1 ? ', global speed' : ''} and delay to the Preons hardcap`; }
        if (globalSave.SRSettings[0]) { getId('specials').ariaLabel = 'Stars remnants'; }
    } else if (player.stage.active === 5) {
        const img1 = getQuery('#special1 > img') as HTMLImageElement;
        specialHTML.cache.innerHTML.set(img1, 'Group');
        cacheImage(img1, 'Used_art/Galaxy%20group.png');
        img1.alt = 'Galaxy groups';
        getId('special1').dataset.title = 'Galaxy groups';
        getId('special1Cur').style.color = 'var(--gray-text)';

        const img2 = getQuery('#special2 > img') as HTMLImageElement;
        specialHTML.cache.innerHTML.set(img2, 'Cluster');
        cacheImage(img2, 'Used_art/Galaxy%20cluster.png');
        img2.alt = 'Galaxy clusters';
        getId('special2').dataset.title = 'Galaxy clusters';
        getId('special2Cur').style.color = 'var(--gray-text)';
        if (globalSave.SRSettings[0]) { getId('specials').ariaLabel = 'Merge results'; }
    }
};

/** @param padding 'exponent' value will behave as true, but only after number turns into its shorter version */
export const format = (input: number | Overlimit, settings = {} as { type?: 'number' | 'input' | 'time' | 'income', padding?: boolean | 'exponent' }): string => {
    if (typeof input === 'object') { return input?.format(settings as any); }
    const type = settings.type ?? 'number';
    let padding = settings.padding;

    let extra;
    if (type === 'income') { //1.2345e6 per second
        const inputAbs = Math.abs(input);
        if (inputAbs >= 1) {
            extra = 'per second';
        } else if (inputAbs >= 1 / 60) {
            input *= 60;
            extra = 'per minute';
        } else if (inputAbs >= 1 / 3600) {
            input *= 3600;
            extra = 'per hour';
        } else if (inputAbs >= 1 / 86400) {
            input *= 86400;
            extra = 'per day';
        } else if (inputAbs >= 1 / 31556952) {
            input *= 31556952;
            extra = 'per year';
        } else if (inputAbs >= 1 / 3.1556952e10) {
            input *= 3.1556952e10;
            extra = 'per millennium';
        } else if (inputAbs >= 1 / 3.1556952e13) {
            input *= 3.1556952e13;
            extra = 'per megaannum';
        } else {
            input *= 3.1556952e16;
            extra = 'per eon';
        }

        padding ??= true;
    } else if (type === 'time') { //12 Minutes 34 Seconds
        const inputAbs = Math.abs(input);
        if (inputAbs < 60) {
            extra = 'seconds';
        } else if (inputAbs < 3600) {
            const minutes = Math.trunc(input / 60);
            const seconds = Math.trunc(input - minutes * 60);
            if (padding === false && seconds === 0) { return `${minutes} minutes`; }
            return `${minutes} minutes ${seconds} seconds`;
        } else if (inputAbs < 86400) {
            const hours = Math.trunc(input / 3600);
            const minutes = Math.trunc(input / 60 - hours * 60);
            if (padding === false && minutes === 0) { return `${hours} hours`; }
            return `${hours} hours ${minutes} minutes`;
        } else if (inputAbs < 31556952) {
            const days = Math.trunc(input / 86400);
            const hours = Math.trunc(input / 3600 - days * 24);
            if (padding === false && hours === 0) { return `${days} days`; }
            return `${days} days ${hours} hours`;
        } else if (inputAbs < 3.1556952e10) {
            const years = Math.trunc(input / 31556952);
            const days = Math.trunc(input / 86400 - years * 365.2425);
            if (padding === false && days === 0) { return `${years} years`; }
            return `${years} years ${days} days`;
        } else if (inputAbs < 3.1556952e13) {
            input /= 3.1556952e10;
            extra = 'millenniums';
        } else if (inputAbs < 3.1556952e16) {
            input /= 3.1556952e13;
            extra = 'megaannums';
        } else {
            input /= 3.1556952e16;
            extra = 'eons';
        }

        padding ??= true;
    }
    if (!isFinite(input)) { return extra !== undefined ? `${input} ${extra}` : `${input}`; }

    const inputAbs = Math.abs(input);
    if (inputAbs >= 1e6 || (inputAbs < 1e-4 && inputAbs > 0)) { //1.23e123 (-1.23e-123)
        if (padding === 'exponent') { padding = true; }

        let digits = Math.floor(Math.log10(inputAbs));
        let precision = 3 - Math.floor(Math.log10(Math.abs(digits)));
        let result = Math.round(input / 10 ** (digits - precision)) / 10 ** precision;
        if (Math.abs(result) === 10) { //To remove rare bugs
            result /= 10;
            digits++;
            if (digits === -4) { return format(1e-4 * result, settings); }
            if (padding) { precision = 3 - Math.floor(Math.log10(Math.abs(digits))); }
        }

        let formated = padding ? result.toFixed(precision) : `${result}`;
        if (type === 'input') { return `${formated}e${digits}`; }
        formated = `${formated.replace('.', globalSave.format[0])}e${digits}`;
        return extra !== undefined ? `${formated} ${extra}` : formated;
    }

    { //12345 (-12345)
        let precision = inputAbs < 10 ? 5 : (5 - Math.floor(Math.log10(inputAbs)));
        const result = Math.round(input * 10 ** precision) / 10 ** precision;

        const resultAbs = Math.abs(result); //To remove rare bugs
        if (resultAbs === 1e3 && (extra === 'millenniums' || extra === 'megaannums')) { return format(result * (extra === 'millenniums' ? 3.1556952e10 : 3.1556952e13), settings); }
        if (resultAbs === 1e6) { return format(result, settings); }
        if (padding === 'exponent') {
            padding = false;
        } else if (padding) { precision = resultAbs < 10 ? 5 : (5 - Math.floor(Math.log10(resultAbs))); }

        let formated = padding ? result.toFixed(precision) : `${result}`;
        if (type === 'input') { return formated; }
        let index = formated.indexOf('.');
        if (index !== -1) {
            formated = `${formated.slice(0, index)}${globalSave.format[0]}${formated.slice(index + 1)}`;
        } else { index = formated.length; }
        if (index > (result < 0 ? 4 : 3)) {
            index -= 3;
            formated = `${formated.slice(0, index)}${globalSave.format[1]}${formated.slice(index)}`;
        }
        return extra !== undefined ? `${formated} ${extra}` : formated;
    }
};

export const stageUpdate = (changed = true, ignoreOffline = false) => {
    assignResetInformation.activeStages(ignoreOffline || !global.offline.active);
    if (!ignoreOffline && global.offline.active) {
        if (!global.offline.stage[1]) { global.offline.stage[1] = changed; }
        return;
    }
    const { stageInfo, buildingsInfo } = global;
    const { active, current } = player.stage;
    const highest = player.progress.main;
    const vacuum = player.inflation.vacuum;

    for (let s = 1; s <= 6; s++) {
        for (const element of getClass(`stage${s}Include`)) { element.style.display = stageInfo.activeVisual.includes(s) ? '' : 'none'; }
        if (!changed) { continue; }
        for (const element of getClass(`stage${s}Only`)) { element.style.display = active === s ? '' : 'none'; }
    }

    const stageWord = getId('stageWord');
    stageWord.textContent = stageInfo.word[current];
    stageWord.style.color = `var(--${stageInfo.textColor[current]}-text)`;
    if (vacuum || active === 4 || active === 5) { getId('reset1Button').textContent = highest >= 10 ? (current >= 5 ? 'Requirements are met' : "Requires '[26] Iron' Element") : 'Requirements are unknown'; }
    if (player.challenges.active !== null) {
        getId('currentChallenge').style.display = '';
        const currentID = getQuery('#currentChallenge > span');
        currentID.textContent = global.challengesInfo[player.challenges.active].name;
        currentID.style.color = `var(--${global.challengesInfo[player.challenges.active].color}-text)`;
    } else { getId('currentChallenge').style.display = 'none'; }

    if (highest < 25) {
        if (highest < 17) { getId('globalStatsButton').style.display = vacuum && current >= 2 ? '' : 'none'; }
        if (highest < 18) { getId('stageSelect').style.display = stageInfo.activeVisual.length > 1 ? '' : 'none'; }
        if (active === 6) { getId('verse1').style.display = 'none'; }
    }
    if (!vacuum) {
        getId('strangePeak').style.display = active === Math.min(current, 5) || active === 4 || active === 5 ? '' : 'none';
    }

    if (!changed) {
        visualUpdate(ignoreOffline);
        numbersUpdate(ignoreOffline);
        return;
    }
    if (globalSave.SRSettings[0]) { getId('SRStage').textContent = `Current active Stage is ${stageInfo.word[active]}${active !== global.trueActive ? `, will be changed to ${stageInfo.word[global.trueActive]} after changing tab` : ''}`; }
    global.debug.visited.upgrades = false;

    const footerStatsHTML = specialHTML.footerStatsHTML[active];
    for (let i = Math.max(buildingsInfo.maxActive[active], 2); i < specialHTML.lastBuilding; i++) { getId(`building${i}`).style.display = 'none'; }
    for (let i = footerStatsHTML.length; i < specialHTML.lastFooterStat; i++) { getId(`footerStat${i + 1}`).style.display = 'none'; }

    const showF: number[] = []; //Footer stats
    if (active === 1) {
        showF.push(0, 1);
        getId('specials').style.display = 'none';
        getId('resetExtraFooter').style.display = 'none';
    } else if (active === 2) {
        showF.push(0, 1);
        getId('specials').style.display = 'none';
        getId('resetExtraFooter').style.display = 'none';
        if (vacuum) { getId('stageInfo').style.display = ''; }
    } else if (active === 3) {
        showF.push(0);
        global.debug.rankUpdated = null;
        getId('specials').style.display = 'none';
        getId('resetExtraFooter').style.display = 'none';
        getId('reset0Main').style.display = '';
        if (vacuum) { getId('stageInfo').style.display = ''; }
    } else if (active === 4) {
        showF.push(0, 1);
        getId('stageInfo').style.display = '';
        getId('resetExtraFooter').textContent = 'Galaxy';
    } else if (active === 5) {
        showF.push(0, 1, 2);
        getId('stageInfo').style.display = '';
        getId('special3').style.display = 'none';
        if (vacuum) { getId('building2').style.display = ''; }
        setRemnants();
        getId('resetExtraFooter').textContent = 'Collapse';
    } else if (active === 6) {
        showF.push(0);
        getId('stageInfo').style.display = '';
        getId('autoWaitMain').style.display = '';
        getId('specials').style.display = 'none';
        getId('resetExtraFooter').textContent = 'Merge';
    }
    getId('buildings').style.display = '';
    getId('building1').style.display = '';
    (getId('autoWaitInput') as HTMLInputElement).value = format(player.toggles.waitX[active], { type: 'input' });

    specialHTML.lastBuilding = buildingsInfo.maxActive[active];
    for (let i = 1; i < specialHTML.lastBuilding; i++) {
        cacheImage(getQuery(`#building${i} > img`), `Used_art/${specialHTML.buildingHTML[active][i - 1]}`);
        getId(`building${i}Name`).textContent = buildingsInfo.name[active][i];
        getQuery(`#building${i}ProdDiv > span`).textContent = buildingsInfo.type[active][i - 1];
        getId(`building${i}ProdDiv`).dataset.title = buildingsInfo.hoverText[active][i - 1];
        toggleSwap(i, 'buildings');
    }

    specialHTML.lastFooterStat = footerStatsHTML.length;
    for (let i = 0; i < specialHTML.lastFooterStat; i++) {
        if (showF.includes(i)) { getId(`footerStat${i + 1}`).style.display = ''; }
        cacheImage(getQuery(`#footerStat${i + 1} > img`), `Used_art/${footerStatsHTML[i][0]}`);
        getQuery(`#footerStat${i + 1} > p`).className = footerStatsHTML[i][1];
        getQuery(`#footerStat${i + 1} span`).textContent = footerStatsHTML[i][2];
    }
    getId('reset0Footer').textContent = specialHTML.resetHTML[active];

    const bodyStyle = document.documentElement.style;
    bodyStyle.setProperty('--stage-text', `var(--${stageInfo.textColor[active]}-text)`);
    bodyStyle.setProperty('--stage-subtext', `var(--${stageInfo.textColor[active === 6 ? 3 : active]}-text)`);
    bodyStyle.setProperty('--stage-button-border', stageInfo.buttonBorder[active]);
    bodyStyle.setProperty('--stage-image-borderColor', stageInfo.imageBorderColor[active]);
    bodyStyle.setProperty('--image-border', `url("Used_art/Stage${active} border.png")`);
    cacheImage(getId('borderCache'), `Used_art/Stage${active}%20border.png`);

    visualUpdate(ignoreOffline);
    numbersUpdate(ignoreOffline);
    if (globalSave.theme === null) { setTheme(); }
};
